# AI Context: Splitwise Clone App

This file serves as the absolute source of truth for building, deploying, and recreating the Splitwise Clone application. Another developer or AI agent should be able to replicate the exact application and codebase using the details provided below.

---

## 1. Product Understanding & Scope

### Core Workflows
1. **User Authentication**: Sign up and Log in.
2. **Group Management**:
   - Create groups (name, description).
   - Add users to a group (invite by email; if user does not exist, show an error or create a placeholder).
   - Remove users from a group (allowed only if their net balance in the group is exactly 0).
3. **Expense Management**:
   - Add expenses within a group.
   - Core fields: Title/Description, Amount, Payer (single payer), Split Type, Splits configuration, Date.
   - Split Methods:
     - **Equally**: Split total cost evenly among selected group members.
     - **Unequally**: Specify exact dollar amounts per user.
     - **By Percentage**: Specify percentages per user (must sum to 100%).
     - **By Share**: Specify portions (shares) per user (e.g., A: 2 shares, B: 1 share).
   - Real-time chat inside each expense.
4. **Balances & Settlements**:
   - Calculate group-wise balance (who owes whom within the group).
   - Calculate individual balance summary across all groups (total you owe, total you are owed).
   - Record settlements (e.g., A pays B $50 to settle debt).

### In-Scope vs. Out-of-Scope
- **In-Scope**: JWT login, CRUD groups, CRUD expenses with 4 split types, WebSocket-based real-time chat per expense, pairwise debt calculation, recording settlements, responsive UI.
- **Out-of-Scope**: Splitwise's "Simplify Debts" algorithm (we calculate pairwise debts directly), multiple payers for a single expense, uploading receipts, category budgeting, recurring expenses, email notifications.

---

## 2. Technical Stack

- **Frontend**: React (Vite SPA)
- **Styling**: Vanilla CSS (Premium design, custom dark/light theme, modern typography, transitions, card layouts)
- **Backend**: Node.js with Express.js
- **Database**: MySQL (Relational DB)
- **ORM**: Prisma
- **Real-time Chat**: Socket.io / WebSockets (Node.js server handles sockets, React client connects)
- **Authentication**: JWT-based (stored in LocalStorage on frontend, validated via Bearer header on backend)
- **Deployment**:
  - Database: MySQL hosted on Render or PlanetScale/Aiven.
  - Backend: Node.js server hosted on Render.
  - Frontend: React static site hosted on Vercel or Netlify.

---

## 3. Database Schema (Prisma & MySQL)

The database uses relational constraints, indexes on foreign keys, and Decimal types for financial accuracy.

```prisma
datasource db {
  provider = "mysql"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

model User {
  id           Int           @id @default(autoincrement())
  email        String        @unique
  username     String
  passwordHash String
  createdAt    DateTime      @default(now())
  updatedAt    DateTime      @updatedAt

  // Relationships
  groupsCreated   Group[]        @relation("GroupCreator")
  groupMemberships GroupMember[]
  expensesPaid    Expense[]      @relation("ExpensePayer")
  expensesCreated Expense[]      @relation("ExpenseCreator")
  expenseSplits   ExpenseSplit[]
  settlementsPaid Settlement[]   @relation("SettlementPayer")
  settlementsRecv Settlement[]   @relation("SettlementPayee")
  chatMessages    ChatMessage[]
}

model Group {
  id          Int           @id @default(autoincrement())
  name        String
  description String?
  creatorId   Int
  createdAt   DateTime      @default(now())
  updatedAt   DateTime      @updatedAt

  // Relationships
  creator     User          @relation("GroupCreator", fields: [creatorId], references: [id])
  members     GroupMember[]
  expenses    Expense[]
  settlements Settlement[]
}

model GroupMember {
  groupId  Int
  userId   Int
  joinedAt DateTime @default(now())

  // Relationships
  group Group @relation(fields: [groupId], references: [id], onDelete: Cascade)
  user  User  @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@id([groupId, userId])
}

enum SplitType {
  EQUALLY
  UNEQUALLY
  PERCENTAGE
  SHARE
}

model Expense {
  id          Int           @id @default(autoincrement())
  groupId     Int
  description String
  amount      Decimal       @db.Decimal(10, 2)
  payerId     Int
  creatorId   Int
  splitType   SplitType     @default(EQUALLY)
  createdAt   DateTime      @default(now())
  updatedAt   DateTime      @updatedAt

  // Relationships
  group     Group          @relation(fields: [groupId], references: [id], onDelete: Cascade)
  payer     User           @relation("ExpensePayer", fields: [payerId], references: [id])
  creator   User           @relation("ExpenseCreator", fields: [creatorId], references: [id])
  splits    ExpenseSplit[]
  messages  ChatMessage[]
}

model ExpenseSplit {
  id        Int      @id @default(autoincrement())
  expenseId Int
  userId    Int
  amount    Decimal  @db.Decimal(10, 2) // Calculated amount this user owes
  shareVal  Decimal  @db.Decimal(10, 2) // Original input share/percentage/amount

  // Relationships
  expense Expense @relation(fields: [expenseId], references: [id], onDelete: Cascade)
  user    User    @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([expenseId, userId])
}

model Settlement {
  id        Int      @id @default(autoincrement())
  groupId   Int
  payerId   Int
  payeeId   Int
  amount    Decimal  @db.Decimal(10, 2)
  createdAt DateTime @default(now())

  // Relationships
  group Group @relation(fields: [groupId], references: [id], onDelete: Cascade)
  payer User  @relation("SettlementPayer", fields: [payerId], references: [id])
  payee User  @relation("SettlementPayee", fields: [payeeId], references: [id])
}

model ChatMessage {
  id        Int      @id @default(autoincrement())
  expenseId Int
  userId    Int
  message   String   @db.Text
  createdAt DateTime @default(now())

  // Relationships
  expense Expense @relation(fields: [expenseId], references: [id], onDelete: Cascade)
  user    User    @relation(fields: [userId], references: [id], onDelete: Cascade)
}
```

---

## 4. API Design

All endpoints (except auth) require a header `Authorization: Bearer <jwt_token>`.

### Authentication
- `POST /api/auth/register`
  - Body: `{ "email", "username", "password" }`
  - Response: `{ "token", "user": { "id", "email", "username" } }`
- `POST /api/auth/login`
  - Body: `{ "email", "password" }`
  - Response: `{ "token", "user": { "id", "email", "username" } }`
- `GET /api/auth/me`
  - Response: `{ "id", "email", "username" }`

### Groups
- `POST /api/groups`
  - Body: `{ "name", "description" }`
  - Response: Created Group details.
- `GET /api/groups`
  - Response: Array of Groups the user is a member of.
- `GET /api/groups/:id`
  - Response: Detailed Group with members, expenses, and current balances.
- `POST /api/groups/:id/members`
  - Body: `{ "email" }`
  - Response: `{ "message": "User added successfully" }` (Adds existing registered user, or returns 404/error if user not found).
- `DELETE /api/groups/:id/members/:userId`
  - Response: Success message or error (blocked if balance != 0).

### Expenses
- `POST /api/expenses`
  - Body:
    ```json
    {
      "groupId": 1,
      "description": "Dinner",
      "amount": 90.00,
      "payerId": 1,
      "splitType": "EQUALLY",
      "splits": [
        { "userId": 1, "shareVal": 1 },
        { "userId": 2, "shareVal": 1 },
        { "userId": 3, "shareVal": 1 }
      ]
    }
    ```
  - Response: Created Expense with splits details.
- `GET /api/groups/:id/expenses`
  - Response: Array of expenses in the group.
- `GET /api/expenses/:id`
  - Response: Detailed expense with splits and message history.

### Settlements
- `POST /api/settlements`
  - Body: `{ "groupId", "payerId", "payeeId", "amount" }`
  - Response: Recorded settlement details.

### Balance Summary
- `GET /api/balances/summary`
  - Response:
    ```json
    {
      "totalOwe": 120.00,
      "totalOwed": 50.00,
      "netBalance": -70.00,
      "details": [
        { "userId": 2, "username": "bob", "amount": -120.00 },
        { "userId": 3, "username": "charlie", "amount": 50.00 }
      ]
    }
    ```

---

## 5. Algorithmic Logic

### A. Split Calculations & Rounding

Let $A$ be the total expense amount. Let there be $n$ participants.

1. **EQUALLY**:
   - Each participant's share is $S = \text{round}(A / n, 2)$.
   - Sum of shares $Sum = n \times S$.
   - Difference $Diff = A - Sum$.
   - Adjust the payer's share (or the first participant's share) by $Diff$ to handle rounding issues (e.g. $10.00 split 3 ways: two get $3.33, one gets $3.34).

2. **UNEQUALLY**:
   - Validate that the sum of all individual user shares equals $A$. If not, throw a validation error.

3. **PERCENTAGE**:
   - Validate that the sum of percentages equals exactly $100$.
   - Calculate share for user $i$: $S_i = \text{round}(A \times (P_i / 100), 2)$.
   - Adjust the rounding error by calculating the difference $Diff = A - \sum S_i$ and adding it to the participant with the largest percentage.

4. **SHARE**:
   - Total shares $T = \sum \text{shares}_i$.
   - Share for user $i$: $S_i = \text{round}(A \times (\text{shares}_i / T), 2)$.
   - Adjust rounding error $Diff = A - \sum S_i$ by adding it to the first participant's split.

### B. Pairwise Balance Calculations (Per Group)

To calculate who owes whom in group $G$:

1. Initialize a pairwise balance map `debts[A][B] = 0` where $A$ and $B$ are group members.
2. **Process Expenses**:
   - For each expense in group $G$ paid by user $P$:
     - For each split representing user $U$ who owes $S_U$:
       - If $U \neq P$, then user $U$ owes user $P$ amount $S_U$.
       - Add $S_U$ to `debts[U][P]`.
3. **Process Settlements**:
   - For each settlement in group $G$ where user $X$ paid user $Y$ amount $S_{XY}$:
     - User $X$ owes user $Y$ less, so subtract $S_{XY}$ from `debts[X][Y]`.
4. **Net Pairwise Debts**:
   - For each unique pair $(U_1, U_2)$:
     - Let $D_{12} = \text{debts}[U_1][U_2]$ and $D_{21} = \text{debts}[U_2][U_1]$.
     - If $D_{12} > D_{21}$, net debt is $U_1$ owes $U_2$ amount $D_{12} - D_{21}$.
     - If $D_{21} > D_{12}$, net debt is $U_2$ owes $U_1$ amount $D_{21} - D_{12}$.
     - Update the balances to reflect only net positive pairwise debts.

---

## 6. Real-time Expense Chat

1. When a user views an Expense details page, the client connects to a Socket.io room: `expense:<expenseId>`.
2. When a user sends a chat message:
   - The message is saved to the database (`ChatMessage` model).
   - The server emits the saved message to all clients in room `expense:<expenseId>`.
   - The receiving clients append the message to their UI chat feed in real time.

---

## 7. UI Screens & Frontend Structure

The application will feature a modern, responsive interface using a clean, CSS grid/flexbox layout.

- **Dashboard / Home**:
  - Highlights: Total you owe, Total you are owed, Net balance.
  - List of active groups.
  - Quick action: "Create Group".
- **Group Detail Screen**:
  - Left panel/Top: Group name, description, member list (with invite form).
  - Center/Main: List of expenses in this group, plus recorded settlements.
  - Right panel: Pairwise balances summary ("Bob owes you $20", "You owe Alice $10").
  - Action buttons: "Add Expense", "Settle Up".
- **Add Expense Modal**:
  - Fields: Description, Amount, Paid By (select dropdown), Split Type (tabs/buttons: Equal, Unequal, %, Share), Splits fields (dynamic inputs based on selected group members).
- **Expense Detail View**:
  - Detailed split breakdown.
  - Live Chat window (Socket.io) with scrollable messages and input field.
- **Settle Up Modal**:
  - Fields: Payer (from list of members), Recipient (from list of members), Amount, Date. Automatically populates based on suggested debts.

---

## 8. Development Logs & History

### Changes Made During Implementation
- *Initial setup: Drafted AI_CONTEXT.md.*

### Known Limitations
- Simple pairwise netting only; does not simplify debts across third parties (e.g. A owes B owes C does not simplify to A owes C).
- Multiple payers per expense is not supported.
