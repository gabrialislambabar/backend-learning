# Backend Learning

A hands-on repository for learning backend development step by step—from foundational servers and APIs to databases, authentication, and deployment.

## Repository Structure

Each topic lives in its own folder with its own dependencies and setup:

```text
backendPractice/
├── lesson1/        # Getting started with Node.js & packages
├── .gitignore      # Ignores node_modules, .env, logs, and build artifacts across all subfolders
└── README.md
```

## Getting Started

1. **Clone the repository**
   ```bash
   git clone <your-repo-url>
   cd backendPractice
   ```

2. **Navigate to a lesson and install dependencies**
   ```bash
   cd lesson1
   npm install
   ```

3. **Run the lesson**
   Check the `scripts` section in the lesson's `package.json` (for example, `npm start` or `npm run dev`).

## Learning Roadmap

- [x] **Lesson 1** — Project setup & Node.js basics (`lesson1/`)
- [ ] **Lesson 2** — HTTP servers & routing
- [ ] **Lesson 3** — REST APIs & middleware
- [ ] **Lesson 4** — Databases & persistence
- [ ] **Lesson 5** — Authentication & security

## Notes

- Keep secrets out of Git—use `.env` files locally (already ignored by `.gitignore`) and document required variables in `.env.example`.
- Each lesson is self-contained so you can experiment freely without breaking earlier work.
