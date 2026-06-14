# Splitwise Clone Application

A simplified, premium-designed Splitwise clone built in 2 days. This application enables groups of users to log shared bills, divide costs dynamically (equally, unequally, by percentage, or by share), track overall balances, record repayment settlements, and discuss expenses in real-time.

---

## 🚀 Key Features
1. **User Authentication**: JWT-based login and signup.
2. **Group Management**: Create groups, invite users by email, and remove members (blocked if the member has a non-zero net balance).
3. **Expense Tracking**:
   - Supports 4 split types: Equal, Unequal (exact dollars), Percentage (must sum to 100%), and Shares (ratio-based).
   - Resolves rounding errors dynamically (allocating remaining cents to the first participant/payer).
4. **Group & Global Balances**:
   - Dynamic pairwise debt calculation (who owes whom) inside groups.
   - Aggregate global balance summary netting debts across all groups.
5. **Debt Settlements**: Fast cash payment logging with suggested settlement pre-fills.
6. **Real-time Discussion**: Instant message broadcasts (Socket.io) inside specific expenses.
7. **Premium Obsidian Dark UI**: Styled using custom CSS with smooth layout transitions, blurs, and indicators.

---

## 🛠️ Tech Stack
- **Frontend**: React (Vite SPA) & Vanilla CSS
- **Backend**: Node.js & Express.js
- **Database**: MySQL (Relational Database)
- **ORM**: Prisma (Type-safe client & migration schema)
- **Real-Time**: Socket.io / WebSockets
- **AI Collaborator**: Antigravity (Advanced Agentic Coding Assistant designed by Google DeepMind)

---

## 📦 Installation & Setup

### Prerequisites
- **Node.js**: v18.0.0 or higher
- **npm**: v9.0.0 or higher
- **MySQL Server**: Ver 8.0+ / 9.x running locally

---

### Step 1: Database Setup
Make sure your MySQL server is running. Create a new database named `splitwise`:

```sql
CREATE DATABASE splitwise;
```

If you are running MySQL in your command line, you can do this by executing:
```bash
mysql -u root -p -e "CREATE DATABASE splitwise;"
```

---

### Step 2: Backend Configuration
1. Navigate to the `backend` folder:
   ```bash
   cd backend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Configure your environmental settings in the `.env` file (create one if not present):
   ```env
   DATABASE_URL="mysql://<user>:<password>@localhost:3306/splitwise"
   PORT=5000
   JWT_SECRET="your_secure_jwt_jwt_secret_key"
   NODE_ENV=development
   ```
   *Note: If your local root account has no password, the URL is: `mysql://root@localhost:3306/splitwise`*

4. Run Prisma schema synchronization to generate database tables:
   ```bash
   npx prisma db push
   ```

5. Start the backend development server:
   ```bash
   npm run dev
   ```
   The backend server will run on [http://localhost:5000](http://localhost:5000).

---

### Step 3: Frontend Configuration
1. Open a new terminal and navigate to the `frontend` folder:
   ```bash
   cd ../frontend
   ```
2. Install packages:
   ```bash
   npm install
   ```
3. Start the Vite React client dev server:
   ```bash
   npm run dev
   ```
   Open your browser and navigate to the local client URL (usually [http://localhost:5173](http://localhost:5173)).

---

## ⚙️ Development Note on Local MySQL Datadir (Windows)
If you encounter permission issues starting the local MySQL Windows service, you can run a completely user-level self-contained database inside the project workspace directory:

1. Initialize a custom data directory:
   ```powershell
   & "C:\Program Files\MySQL\MySQL Server 9.3\bin\mysqld.exe" --initialize-insecure --datadir="D:\clone app\db_data"
   ```
2. Launch the database engine:
   ```powershell
   & "C:\Program Files\MySQL\MySQL Server 9.3\bin\mysqld.exe" --datadir="D:\clone app\db_data" --port=3306 --console
   ```
3. Log in without a password and run the database creation:
   ```powershell
   mysql -u root -e "CREATE DATABASE splitwise;"
   ```
