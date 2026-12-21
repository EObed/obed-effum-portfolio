import type IProject from "@/types/IProject"

export const projects: IProject[] = [
    {
        slug: "quickdraw",
        title: "QuickDraw",
        images: ["/images/projects/quickdraw1.png", "/images/projects/quickdraw2.png", "/images/projects/quickdraw3.png", "/images/projects/quickdraw4.png"],
        description:
            "A real-time multiplayer trivia game where 2 to 12 players join a room by code or QR code and the first correct answer wins each question. Ties are settled in a shootout, and the host can play along or run the game on a big screen. " +
            "The server decides every answer, score and timer, handles each room's actions in order to prevent race conditions, and picks live games back up after a restart.",
        techStack: ["Next.js", "TypeScript", "Tailwind", "Node.js", "Express", "Socket.io", "PostgreSQL", "Prisma"],
        link: "https://quickdraw-trivia.vercel.app",
    },
    {
        slug: "trendipay-api-portal",
        title: "TrendiPay API Portal",
        images: ["/images/projects/portal1.png", "/images/projects/portal2.png", "/images/projects/portal3.png", "/images/projects/portal4.png"],
        description:
            "A web app for users of the TrendiPay API to monitor their transactions and receive real-time analytics. The app also allows these users to revoke and regenerate API keys. The app also allows TrendiPay admins to view transactions and analytics on all their users. The app is also able" +
            " to detect suspected fraudulent transactions and display them to admins in an intuitive way to aid admins to take the necessary actions",
        techStack: ["Next.js", "Socket.io", "Tailwind", "Tanstack Query"],
    },
    {
        slug: "dispursa",
        title: "Dispursa",
        images: ["/images/projects/dispursa1.png", "/images/projects/dispursa2.png", "/images/projects/dispursa3.png", "/images/projects/dispursa4.png"],
        description:
            "A web app for making bulk disbursements powered by the TrendiPay API. Users can choose to either enter account details of multiple " +
            "recipients or upload a CSV file containing the account details of the recipients and disburse fund to these recipients. Users can also choose to schedule payments, " +
            "a feature ideal for businesses who would want a simple and seamless solution to handle salary payment to staff among other use cases.",
        techStack: ["Next.js", "Axios", "Socket.io", "Tailwind", "Zustand"],
        link: "https://dispursa.com",
    },
    {
        slug: "trendicheckout",
        title: "TrendiCheckout",
        images: ["/images/projects/checkout1.png", "/images/projects/checkout2.png", "/images/projects/checkout3.png", "/images/projects/checkout4.png"],
        description:
            "A checkout system for businesses and individuals who want to receive payments via mobile money, bank or cards. Users are given terminals that can be accessed via links or custom QR codes that they can share with customers to facilitate payments." +
            " Ideal for e-commerce platforms, restaurants, clubs and any other businesses that receive payments",
        techStack: ["Next.js", "Fetch API", "Socket.io", "Tailwind", "Tanstack Query"],
        link: "https://checkout.trendipay.com",
    },
    {
        slug: "merchant-profiling-system",
        title: "Merchant Profiling System",
        images: ["/images/projects/mps1.png", "/images/projects/mps2.png", "/images/projects/mps3.png", "/images/projects/mps4.png"],
        description:
            "A web app for handling onboarding and KYC processes for individuals and businesses that want to use the TrendiPay API. This app allows various departments of" +
            " TrendiPay Admins (such as finance, support and legal) to review KYC documentation submitted by partners, configure fees to charge each partner per transaction performed, manage the various payment methods available on the TrendiPay API and other administrative tasks.",
        techStack: ["Next.js", "Fetch API", "Tanstack Query", "Tailwind"],
    },
    {
        slug: "cardii",
        title: "Cardii",
        images: ["/images/projects/cardii4.png", "/images/projects/cardii1.png", "/images/projects/cardii2.png", "/images/projects/cardii3.png"],
        description:
            "A solution for a car rental company to gather information from prospective clients. Users can sign up for various services provided by Cardii such as rentals, defensive driving lessons, etc. There is also an admin portal where admins can log in to view information collected from users, create SMS campaigns, etc.",
        techStack: ["Next.js", "Fetch API", "Tanstack Query", "Tailwind"],
        link: "https://www.cardii.net",
    },
    {
        slug: "floe",
        title: "Floe (open source)",
        images: ["/images/projects/floe-home.png", "/images/projects/floe-about.png", "/images/projects/floe3.png", "/images/projects/floe4.png"],
        description:
            "An open-source, encrypted peer-to-peer file transfer tool for the browser, desktop and command line. Files go directly from one device to another over an encrypted WebRTC connection, with no accounts, no uploads and nothing stored on a server. " +
            "Received files are verified against their size and SHA-256 hash, and the web app, Windows desktop app and CLI all share one protocol, so any of them can send to any other, even across different networks.",
        techStack: ["Next.js", "TypeScript", "WebRTC", "Go"],
        link: "https://floe.one",
    },
    {
        slug: "opentodo",
        title: "OpenTodo (open source)",
        images: ["/images/projects/opentodo1.png", "/images/projects/opentodo2.png", "/images/projects/opentodo3.png", "/images/projects/opentodo4.png"],
        description:
            "An open-source, local-first task manager you can host yourself. Every device keeps a full copy of your tasks, so the app is fast and works offline, syncing changes when a connection returns. " +
            "Users can capture tasks in plain language, plan their day on a calendar, track focus time, organise work on boards and share projects with family or teams, all from a single self-hosted server.",
        techStack: ["React", "TypeScript", "Tailwind", "Go", "SQLite"],
        link: "https://open-todo.app",
    },
]
