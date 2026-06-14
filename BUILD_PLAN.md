# Build Plan - Splitwise Clone

This document outlines the product research, technical architecture, AI collaboration process, and engineering tradeoffs made during the design phase of the Splitwise Clone application.

---

## 1. Product Research

### Study of Splitwise Features
Splitwise is a popular bill-splitting application designed to reduce the stress of shared expenses. Our research identified the following core product flows:
- **Groups**: Central hub where friends/roommates gather. Members can be added or removed.
- **Expenses**: Shared transactions. Payer pays upfront, and cost is divided among participants.
- **Splits**: Splitwise supports several splitting modes (equally, unequally, by percentage, by share).
- **Balances**: Real-time listing of who owes whom within a group, as well as an overall summary.
- **Settlement**: Recording a payment (cash or online) from one user to another to zero out the debt.

### Product Assumptions & Scoping Decisions
To build a functional clone in a 2-day timeframe, we scoped out features that do not affect the core utility:
1. **Single Currency**: All calculations are performed in a single default currency ($) to prevent complex exchange-rate conversions.
2. **Simple Pairwise Balances**: We bypass the multi-party "Simplify Debts" optimization algorithm. Debts are calculated directly between the payer and the participants. If Alice owes Bob, and Bob owes Charlie, they settle pairwise.
3. **Single Payer**: Every expense is paid by exactly one user.
4. **Group-Centric**: All expenses must belong to a group for cleaner context and scoping (rather than stand-alone personal transactions).
5. **No External Payment Integration**: Settlements are recorded manually (i.e. "record cash payment") without real bank transfer integrations.

---

## 2. Technical Architecture

### Tech Stack
- **Frontend**: React (Vite) Single Page App. Selected for fast rendering, state management, and component architecture.
- **Styling**: Vanilla CSS. Standardized color tokens, modern typography, grid/flexbox layouts, responsive design, dark-mode styling, and micro-interactions.
- **Backend**: Node.js with Express.js. Selected for its event-driven nature, easy integration with WebSockets, and rapid development speed.
- **Database**: MySQL. Relational database with foreign key constraints, indexing, and transactional guarantees.
- **ORM**: Prisma. Declarative schema representation, automated database migrations, and type-safe query generation.
- **Real-Time Services**: Socket.io for managing bidirectional WebSockets.
- **Hosting**:
  - Frontend static assets: Vercel / Netlify.
  - Backend API server: Render.
  - Database: MySQL instance hosted on Render or Aiven.

### Database Schema & API Design
The application utilizes a highly relational schema containing tables for `User`, `Group`, `GroupMember`, `Expense`, `ExpenseSplit`, `Settlement`, and `ChatMessage`.
Refer to [AI_CONTEXT.md](file:///d:/clone%20app/AI_CONTEXT.md) for full schema details.

The APIs are RESTful, secured by a JWT verification middleware. Real-time updates for expense discussion threads are channeled through WebSocket rooms dedicated to specific expense IDs.

---

## 3. AI Collaboration Process

### Interactive Interview
To initiate the project, we ran an interactive interview where the AI presented options and questions regarding the technical stack and feature limits.

- **Frontend choice**: Selected React (Vite) with Vanilla CSS.
- **Backend choice**: Selected Node.js with Express.
- **Database choice**: Selected MySQL with Prisma ORM.
- **Authentication choice**: Selected JWT-based authentication.
- **Real-Time choice**: Selected Socket.io / WebSockets.
- **Balance logic**: Selected simple pairwise balance calculations.
- **Hosting choice**: Selected Render for backend/database and Vercel for frontend.

### Context Maintenance
The file `AI_CONTEXT.md` was established immediately as the single source of truth. It will be updated continuously during implementation whenever schemas, routes, or algorithms change.

---

## 4. Engineering Tradeoffs

### Simplifications
- **Rounding Handling**: A common issue in bill splitting is dividing numbers that result in repeating decimals (e.g. $10.00 split 3 ways). We chose to round each split to 2 decimal places and allocate the remainder (the extra penny) to the first participant or payer. This guarantees the sum of splits equals the exact total amount in the database.
- **Pairwise Balance Netting**: Pairwise netting ensures that if User A owes User B $30 and User B owes User A $20, the app nets it to A owing B $10. However, it does not net across third parties. This reduces algorithmic complexity while maintaining financial correctness.
- **Shadow/Invited Users**: Users must already be registered to be added to groups. This avoids implementing complex email verification and "shadow account" claims.

### Avoided Features
- **File Uploads**: Receipt uploads are excluded to avoid configuring AWS S3 buckets or local disk storage on transient free-tier servers.
- **Audit Logs**: Expense edit history and audits are avoided; updating an expense replaces the record directly.
- **Email Notifications**: Invites and settlements do not trigger transactional emails to keep the backend lightweight and self-contained.

### Future Improvements
With more time, we would implement:
1. Full debt simplification algorithm using a min-flow algorithm.
2. Dynamic multi-currency conversions using a third-party exchange rate API.
3. Multiple payers for single bills (e.g., A paid $40, B paid $60 of a $100 bill).
