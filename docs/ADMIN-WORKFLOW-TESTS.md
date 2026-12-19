# FiveAside administrator workflow tests

Use a test database rather than production data while carrying out these checks.

## 1. Sign-in and access

- [ ] Start the application with a valid `.env` file.
- [ ] Sign in with the configured administrator username and password.
- [ ] Confirm the dashboard opens and the navigation modules are visible.
- [ ] Sign out and confirm protected screens require another sign-in.

## 2. Team directory and competition entries

- [ ] Register a club with its name, manager and contact number.
- [ ] Edit the club and confirm the changes remain after refreshing.
- [ ] Search for the club in the directory.
- [ ] Enter the club into the league.
- [ ] Remove it from the league and confirm the action is reflected in the list.
- [ ] Confirm a team cannot be deleted from an entry while it still has fixtures.

## 3. Players and match performance

- [ ] Add a player to a registered club.
- [ ] Change the player's position and save.
- [ ] Create a league fixture between two entered league teams.
- [ ] Record both scores.
- [ ] Add a match record for a player who belongs to one of the two teams.
- [ ] Confirm goals and clean sheets are reflected in the player statistics.

## 4. League fixtures and results

- [ ] Create a fixture for a new gameweek.
- [ ] Edit its kickoff time and teams.
- [ ] Record a result by entering both scores.
- [ ] Confirm the standings update from the recorded result.
- [ ] Confirm a team cannot play itself.
- [ ] Confirm teams not entered in the league cannot be selected for a new fixture.

## 5. Tournaments

- [ ] Create a tournament with a date, venue and team capacity.
- [ ] Add teams from the directory.
- [ ] Assign teams to groups.
- [ ] Create a group match and a knockout match.
- [ ] Record a match result and penalty score where applicable.
- [ ] Confirm the team capacity limit prevents extra entries.

## 6. Friendlies

- [ ] Enter two clubs into the friendlies competition.
- [ ] Schedule a friendly match with a venue and kickoff time.
- [ ] Record the result.
- [ ] Confirm the friendly is not included in the official league standings.

## 7. Finance

- [ ] Record a registration fee for a team.
- [ ] Record a partial payment and verify the remaining balance.
- [ ] Record the full payment and verify the status changes to Paid.
- [ ] Confirm finance totals are visible only after administrator sign-in.

## 8. Users and sponsors

- [ ] Add a second administrator account with a unique username.
- [ ] Sign out and test the new account.
- [ ] Edit the account without changing its password.
- [ ] Add a sponsor and update its details.
- [ ] Confirm the sponsor record remains after a page refresh.

## 9. Responsive layout and usability

- [ ] Check each admin module on a desktop display.
- [ ] Check the same modules on a tablet-width display.
- [ ] Check the same modules on a phone-width display.
- [ ] Confirm forms, buttons, filters and navigation remain usable.
- [ ] Confirm the browser console has no uncaught JavaScript errors.
