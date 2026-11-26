"use client"

import { useEffect, useRef } from "react"
import { cn } from "@/lib/utils"

const FONT_PX = 13
const LINE_H = 20
const FRAME_MS = 1000 / 30
/** Seconds per typed character, as [min, extra random] */
const TYPE_PACE = [0.028, 0.05] as const
/** Pause at the end of each line, as [min, extra random] */
const LINE_PAUSE = [0.12, 0.3] as const
/** How long a finished file stays up before the next one starts */
const FILE_HOLD = 3.5
const FADE_OUT = 0.6
/** Below this canvas width the editor moves from the right-hand side to the space under the text */
const SIDE_MIN_WIDTH = 980
/** Resting brightness of the code, from 0 to 1 */
const BASE_ALPHA = 0.22
const TYPING_ALPHA = 0.5

const FILES = [
    `// hooks/useTransactions.ts
import { useEffect } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { api } from "@/lib/api"
import { socket } from "@/lib/socket"
import type { Transaction } from "@/types"

export function useTransactions(merchantId: string) {
    const queryClient = useQueryClient()
    const key = ["transactions", merchantId]

    useEffect(() => {
        const onUpdate = (tx: Transaction) => {
            queryClient.setQueryData<Transaction[]>(key, (prev = []) =>
                [tx, ...prev.filter((t) => t.id !== tx.id)],
            )
        }
        socket.on(\`merchant:\${merchantId}:tx\`, onUpdate)
        return () => {
            socket.off(\`merchant:\${merchantId}:tx\`, onUpdate)
        }
    }, [merchantId])

    return useQuery({
        queryKey: key,
        queryFn: () => api.get(\`/merchants/\${merchantId}/transactions\`),
        refetchInterval: 30_000,
    })
}`,
    `// lib/disburse.ts
import { parse } from "papaparse"
import { api } from "@/lib/api"
import type { Recipient, Payout } from "@/types"

const BATCH_SIZE = 50

export async function disburse(file: File, scheduleAt?: Date) {
    const { data } = parse<Recipient>(await file.text(), { header: true })
    const recipients = data.filter((r) => r.account && r.amount > 0)

    const batches: Recipient[][] = []
    for (let i = 0; i < recipients.length; i += BATCH_SIZE) {
        batches.push(recipients.slice(i, i + BATCH_SIZE))
    }

    const results: Payout[] = []
    for (const batch of batches) {
        const res = await api.post("/payouts/bulk", {
            recipients: batch,
            scheduleAt: scheduleAt?.toISOString(),
        })
        results.push(...res.data)
    }

    return { total: recipients.length, results }
}`,
    `// server/webhooks.go
package server

import (
    "crypto/hmac"
    "crypto/sha256"
    "encoding/hex"
    "io"
    "net/http"
)

func (s *Server) handleWebhook(w http.ResponseWriter, r *http.Request) {
    body, err := io.ReadAll(r.Body)
    if err != nil {
        http.Error(w, "bad request", http.StatusBadRequest)
        return
    }

    mac := hmac.New(sha256.New, []byte(s.webhookSecret))
    mac.Write(body)
    want := hex.EncodeToString(mac.Sum(nil))
    if !hmac.Equal([]byte(want), []byte(r.Header.Get("X-Signature"))) {
        http.Error(w, "invalid signature", http.StatusUnauthorized)
        return
    }

    s.events <- body
    w.WriteHeader(http.StatusAccepted)
}`,
]

const KEYWORDS = new Set([
    "import", "from", "export", "const", "let", "function", "return", "async", "await", "for", "of",
    "if", "else", "new", "type", "interface", "true", "false", "null", "undefined", "package", "func",
    "nil", "var", "range", "go", "chan", "struct",
])

type Kind = "keyword" | "string" | "comment" | "number" | "type" | "call" | "plain" | "punct"
type Segment = { text: string; kind: Kind }
type Line = { segments: Segment[]; length: number; indent: number }
type Palette = Record<Kind, string> & { gutter: string; caret: string; highlight: string }

const readPalette = (): Palette => {
    const s = getComputedStyle(document.documentElement)
    const v = (name: string) => s.getPropertyValue(name).trim()
    return {
        keyword: v("--red"),
        string: v("--lime"),
        comment: v("--overlay2"),
        number: v("--orange"),
        type: v("--yellow"),
        call: v("--blue"),
        plain: v("--fg"),
        punct: v("--subtext0"),
        gutter: v("--overlay1"),
        caret: v("--green"),
        highlight: v("--surface1"),
    }
}

const TOKEN = /(\/\/.*$)|("(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`)|(\b\d[\d_]*\b)|([A-Za-z_$][\w$]*)|(\s+)|(.)/g

/** A small highlighter that covers the TypeScript and Go in FILES */
const tokenize = (source: string): Line[] =>
    source.split("\n").map((text) => {
        const segments: Segment[] = []
        for (const m of text.matchAll(TOKEN)) {
            const [whole, comment, str, num, ident] = m
            let kind: Kind = "punct"
            if (comment) kind = "comment"
            else if (str) kind = "string"
            else if (num) kind = "number"
            else if (ident) {
                const after = text.slice((m.index ?? 0) + whole.length).trimStart()
                if (KEYWORDS.has(ident)) kind = "keyword"
                else if (/^[A-Z]/.test(ident)) kind = "type"
                else if (after.startsWith("(") || after.startsWith("<")) kind = "call"
                else kind = "plain"
            } else if (/^\s+$/.test(whole)) kind = "plain"
            segments.push({ text: whole, kind })
        }
        return { segments, length: text.length, indent: text.length - text.trimStart().length }
    })

const PARSED = FILES.map(tokenize)

/**
 * A code editor that types itself out in the background, with syntax
 * highlighting and line numbers. The code rests faded; the line under the
 * pointer lights up to full brightness.
 */
const AsciiTypingEditor = ({ className }: { className?: string }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null)

    useEffect(() => {
        const canvas = canvasRef.current
        const host = canvas?.parentElement
        const ctx = canvas?.getContext("2d")
        if (!canvas || !host || !ctx) return

        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches

        let width = 0
        let height = 0
        let charW = 7.8
        const region = { x0: 0, y0: 0, x1: 0, y1: 0 }
        let visibleLines = 0
        let palette = readPalette()
        const pointer = { x: -1e4, y: -1e4 }

        let fileIndex = 0
        let lines = PARSED[0]
        /** Typing position: line and characters typed on it */
        let line = 0
        let col = 0
        let wait = 0.6
        /** Seconds left before switching file, once this one is done */
        let hold = -1
        let fade = 1
        let scroll = 0
        let glow = new Float32Array(lines.length)

        let raf = 0
        let last = 0
        let onScreen = true

        const openFile = (i: number) => {
            fileIndex = i % PARSED.length
            lines = PARSED[fileIndex]
            glow = new Float32Array(lines.length)
            line = 0
            col = 0
            wait = 0.4
            hold = -1
            fade = 1
            scroll = 0
        }

        const finishFile = () => {
            line = lines.length - 1
            col = lines[line].length
        }

        const layout = () => {
            const rect = canvas.getBoundingClientRect()
            width = rect.width
            height = rect.height
            const dpr = Math.min(window.devicePixelRatio || 1, 2)
            canvas.width = Math.round(width * dpr)
            canvas.height = Math.round(height * dpr)
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
            ctx.font = `${FONT_PX}px ${getComputedStyle(canvas).fontFamily}`
            ctx.textBaseline = "middle"
            charW = ctx.measureText("M").width || 7.8

            if (width >= SIDE_MIN_WIDTH) {
                // Beside the intro text, full height
                region.x0 = Math.max(width * 0.5, 660)
                region.y0 = 56
                region.x1 = width - 24
                region.y1 = height - 24
            } else {
                // Under the intro text, in the space the hero leaves free
                const box = canvas.getBoundingClientRect()
                const container = host.querySelector("[data-hero-text]")
                const textBottom = Math.max(
                    0,
                    ...Array.from(container?.children ?? []).map((el) => el.getBoundingClientRect().bottom - box.top),
                )
                region.x0 = 16
                region.y0 = textBottom + 32
                region.x1 = width - 16
                region.y1 = height - 16
            }
            visibleLines = Math.max(0, Math.floor((region.y1 - region.y0) / LINE_H))
        }

        const update = (dt: number) => {
            if (hold >= 0) {
                hold -= dt
                if (hold < FADE_OUT) fade = Math.max(0, hold / FADE_OUT)
                if (hold <= 0) openFile(fileIndex + 1)
            } else {
                wait -= dt
                while (wait <= 0 && hold < 0) {
                    const current = lines[line]
                    // Editors auto-indent, so the leading whitespace appears at once
                    if (col < current.indent) col = current.indent
                    if (col < current.length) {
                        col++
                        wait += TYPE_PACE[0] + Math.random() * TYPE_PACE[1]
                    } else if (line < lines.length - 1) {
                        line++
                        col = 0
                        wait += current.length ? LINE_PAUSE[0] + Math.random() * LINE_PAUSE[1] : 0.05
                    } else {
                        hold = FILE_HOLD + FADE_OUT
                    }
                }
            }

            // Keep the line being typed in view, a couple of lines above the bottom
            const target = Math.max(0, line - visibleLines + 3)
            scroll += (target - scroll) * (reducedMotion ? 1 : Math.min(1, dt * 6))

            // Lines near the pointer brighten, then ease back down when it moves on
            const hovered = hoveredLine()
            const ease = reducedMotion ? 1 : Math.min(1, dt * 10)
            for (let i = 0; i < glow.length; i++) {
                const d = Math.abs(i - hovered)
                const t = hovered < 0 ? 0 : d === 0 ? 1 : d === 1 ? 0.35 : 0
                glow[i] += (t - glow[i]) * ease
            }
        }

        const hoveredLine = () => {
            if (pointer.x < region.x0 - 24 || pointer.x > region.x1 || pointer.y < region.y0 || pointer.y > region.y1) return -1
            const i = Math.floor((pointer.y - region.y0) / LINE_H + scroll)
            return i >= 0 && i <= line ? i : -1
        }

        const draw = (t: number) => {
            ctx.clearRect(0, 0, width, height)
            ctx.save()
            ctx.beginPath()
            ctx.rect(region.x0 - 8, region.y0, region.x1 - region.x0 + 16, region.y1 - region.y0)
            ctx.clip()

            const gutterW = 4 * charW
            const first = Math.max(0, Math.floor(scroll))
            for (let i = first; i <= line && i < lines.length; i++) {
                const y = region.y0 + (i - scroll) * LINE_H + LINE_H / 2
                if (y > region.y1 + LINE_H) break

                const g = glow[i] ?? 0
                const base = i === line && hold < 0 ? TYPING_ALPHA : BASE_ALPHA
                const alpha = (base + (1 - base) * g) * fade

                if (g > 0.6) {
                    ctx.globalAlpha = (g - 0.6) * 1.2 * fade
                    ctx.fillStyle = palette.highlight
                    ctx.fillRect(region.x0 - 8, y - LINE_H / 2, region.x1 - region.x0 + 16, LINE_H)
                }

                ctx.globalAlpha = alpha * 0.8
                ctx.fillStyle = palette.gutter
                ctx.textAlign = "right"
                ctx.fillText(String(i + 1), region.x0 + gutterW - charW, y)
                ctx.textAlign = "left"

                const limit = i < line ? Infinity : col
                let x = region.x0 + gutterW
                let typed = 0
                ctx.globalAlpha = alpha
                for (const seg of lines[i].segments) {
                    if (typed >= limit || x > region.x1) break
                    const text = seg.text.slice(0, Math.max(0, limit - typed))
                    ctx.fillStyle = palette[seg.kind]
                    ctx.fillText(text, x, y)
                    x += text.length * charW
                    typed += seg.text.length
                }

                // Blinking caret at the typing position
                if (i === line && Math.floor(t * 2) % 2 === 0) {
                    ctx.globalAlpha = Math.max(alpha, 0.6) * fade
                    ctx.fillStyle = palette.caret
                    ctx.fillRect(region.x0 + gutterW + col * charW, y - LINE_H * 0.32, 2, LINE_H * 0.64)
                }
            }

            ctx.restore()
            ctx.globalAlpha = 1
        }

        const loop = (now: number) => {
            raf = requestAnimationFrame(loop)
            if (now - last < FRAME_MS) return
            const dt = Math.min(0.1, (now - last) / 1000)
            last = now
            update(dt)
            draw(now / 1000)
        }

        const start = () => {
            if (reducedMotion || raf || !onScreen || document.hidden) return
            last = performance.now()
            raf = requestAnimationFrame(loop)
        }

        const stop = () => {
            cancelAnimationFrame(raf)
            raf = 0
        }

        const redrawStatic = () => {
            if (!reducedMotion) return
            update(0)
            draw(0)
        }

        const onPointerMove = (e: PointerEvent) => {
            const rect = canvas.getBoundingClientRect()
            pointer.x = e.clientX - rect.left
            pointer.y = e.clientY - rect.top
            redrawStatic()
        }

        const onPointerLeave = () => {
            pointer.x = -1e4
            pointer.y = -1e4
            redrawStatic()
        }

        const onVisibility = () => (document.hidden ? stop() : start())

        const resizeObserver = new ResizeObserver(() => {
            layout()
            redrawStatic()
        })
        resizeObserver.observe(canvas)

        const intersection = new IntersectionObserver(([entry]) => {
            onScreen = entry.isIntersecting
            if (onScreen) start()
            else stop()
        })
        intersection.observe(canvas)

        // Colours come from CSS variables, so re-read them when the theme class flips
        const themeObserver = new MutationObserver(() => {
            palette = readPalette()
            redrawStatic()
        })
        themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] })

        host.addEventListener("pointermove", onPointerMove)
        host.addEventListener("pointerleave", onPointerLeave)
        document.addEventListener("visibilitychange", onVisibility)

        // Glyph width and text block sizes depend on the web font; measure again once it has loaded
        document.fonts?.ready.then(() => {
            layout()
            redrawStatic()
        })

        // With reduced motion there's no typing, so show the first file in full
        if (reducedMotion) finishFile()
        layout()
        redrawStatic()
        start()

        return () => {
            stop()
            resizeObserver.disconnect()
            intersection.disconnect()
            themeObserver.disconnect()
            host.removeEventListener("pointermove", onPointerMove)
            host.removeEventListener("pointerleave", onPointerLeave)
            document.removeEventListener("visibilitychange", onVisibility)
        }
    }, [])

    return (
        <canvas
            ref={canvasRef}
            aria-hidden="true"
            className={cn("pointer-events-none block h-full w-full font-mono", className)}
        />
    )
}

export default AsciiTypingEditor
