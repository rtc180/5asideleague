# Five-A-Side League

A football league website and administration system built with HTML, CSS, JavaScript, Node.js, Express and PostgreSQL.

The interface now uses the supplied purple crowned-lion logo and a consistent purple, white and dark-plum visual identity. The public website and administrator workspace have separate layouts, while continuing to use the same API and PostgreSQL database.

## What is included

### Public website

- League home page with team, player, match and goal totals.
- League standings and match fixtures/results.
- Player goal and goalkeeper clean-sheet statistics.
- Team pages and tournament pages.
- Sponsor information and responsive navigation.

### Administrator workspace

- Dashboard overview and league activity.
- Team directory and competition entries.
- Player registration and player statistics.
- League fixtures, match results and friendlies.
- Tournament setup, groups and knockout matches.
- Finance records, sponsors and user management.

## Technology

- **Frontend:** HTML, CSS and browser JavaScript.
- **Backend:** Node.js and Express.
- **Database:** PostgreSQL, accessed through the `pg` package.

No frontend framework or additional database has been introduced. Existing API routes, database tables and league workflows have been retained.

## Requirements

- Node.js 20.6 or newer.
- PostgreSQL 13 or newer.
- npm, which is included with Node.js.

## Installation

1. Create a PostgreSQL database named `fiveaside` using pgAdmin or the PostgreSQL command line.
2. Copy `.env.example` to a new file named `.env`.
3. Open `.env` and update `DATABASE_URL` with your PostgreSQL username, password, host and database name.
4. Change `ADMIN_USERNAME` and `ADMIN_PASSWORD` to secure values before using the system.
5. Open a terminal in the project folder and install the packages:

   ```bash
   npm install
   ```

6. Create or update the database tables:

   ```bash
   npm run db
   ```

7. Start the web server:

   ```bash
   npm start
   ```

8. Open `http://localhost:3000` in a browser.
9. Select **Login** to open the administrator workspace.

## Existing database installations

The database setup script runs the project's schema file. The schema uses safe table creation and column migration statements for the existing system. It does not ask you to delete the current database.

Even so, make a PostgreSQL backup before applying any update to a live installation.

## Environment settings

The `.env` file is private and should not be uploaded to a public repository.

```env
DATABASE_URL=postgres://postgres:yourpassword@localhost:5432/fiveaside
ADMIN_USERNAME=admin
ADMIN_PASSWORD=change-this-to-a-long-password
PORT=3000
```

## Project structure

```text
fiveaside/
├── db.js                    # Applies the PostgreSQL schema
├── server.js                # Express server and API routes
├── schema.sql               # Database tables and safe migrations
├── seed.sql                 # Optional sample data
├── package.json             # Project scripts and dependencies
├── .env.example             # Example environment configuration
└── public/
    ├── index.html           # Public website shell
    ├── style.css            # Existing layout and component styles
    ├── refined-theme.css    # Purple-lion visual theme and responsive styling
    ├── app.js                # Public pages and data rendering
    ├── admin.js              # Login and administrator workspace
    └── img/
        └── league.png       # Supplied purple crowned-lion league logo
```

## Code style

The frontend is kept in readable HTML, CSS and JavaScript files. New layout sections use descriptive class names, clear indentation and comments to explain the purpose of important sections. The theme is separated into `refined-theme.css`, which makes future colour and spacing adjustments easier without changing the existing league calculations.

## Before going live

- Use HTTPS.
- Set a strong administrator password.
- Keep `.env` private.
- Back up PostgreSQL regularly.
- Replace placeholder social-media links with the league's official pages.
- Confirm the hosting environment has access to the PostgreSQL database.


## Admin workspace refinement

The administrator area now gives each module its own introduction panel and live summary figures.
The figures are calculated from the records already loaded from PostgreSQL; they are not sample values.

The module panels cover:

- Team directory: clubs, league entries and registered players.
- Players: squad size, clubs represented and goalkeepers.
- League: registered teams, fixtures and completed matches.
- Match records: goals, player records and clean sheets.
- Tournaments: events, team entries and cup matches.
- Friendlies: friendly teams, scheduled games and recorded results.
- Finance: fees due, payments received and outstanding balances.
- Users and sponsors: current account and partner counts.

The original forms, API endpoints, competition checks and PostgreSQL tables remain in place.
The new presentation layer does not require a database reset or a schema migration.

## Admin workflow verification

After connecting the project to a test PostgreSQL database, use this checklist before publishing:

1. Sign in with the administrator account from `.env`.
2. Register a team, edit its contact details, search for it and remove it from a competition.
3. Enter two teams into the league, create a fixture and record a result.
4. Add a player to each team and record goals or a clean sheet for a completed fixture.
5. Create a tournament, enter teams, assign groups and add a group or knockout match.
6. Enter teams into friendlies and schedule a friendly without changing league standings.
7. Record a registration payment, then verify the due, paid and outstanding totals.
8. Add and edit an administrator account, then confirm the new account can sign in.
9. Add a sponsor and confirm the public site displays the sponsor information where configured.
10. Sign out, sign back in and confirm the data is still present.

The checks above are a manual integration checklist. They require a reachable PostgreSQL database and valid `.env` credentials; they are not represented as completed live database tests.
