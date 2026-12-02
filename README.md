# Tiffin Log

A small MERN app for keeping a monthly tiffin count with friends. Create a group, add people, and mark how many tiffins each person ate on each day.

Monday through Friday starts at **1**. Saturday and Sunday start at **0**. A number changes only when someone edits that day, so a skipped weekday is stored as 0 and an extra tiffin is stored as 2 or more.

## Run it

MongoDB should be running locally, then:

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

The API is [http://127.0.0.1:4000](http://127.0.0.1:4000). `server/.env` is already set up for this machine, with local name-and-email sign-in turned on. Copy `server/.env.example` if you need a fresh env file.

## Google sign-in

1. In Google Cloud, create an OAuth client ID of type **Web application**.
2. Add `http://localhost:5173` as an authorized JavaScript origin.
3. If the consent screen is in testing, add each friend’s Gmail address as a test user.
4. Put the client ID in `server/.env` as `GOOGLE_CLIENT_ID` and restart the API.
5. Set `DEV_LOGIN=false` before this server is reachable from anywhere except your computer. Local sign-in can sign in as any email that has not already used Google.

Phone OTP is not included. It needs a paid SMS provider. Google sign-in covers a private group without that.

## How a group works

- The person who creates a group is on the grid immediately and is the organizer.
- Anyone in the group can add a person by name and email. Each person can change only their own counts. The organizer can change anyone’s counts.
- A tiffin costs $11.25. The month page has a separate table with each person’s tiffin total and amount for the month.
- The row is visible before that person has an account. Signing in with the same email links the row to them.
- Only the organizer can remove someone or delete the group. Removing someone deletes their counts for that group.
- Counts are kept per group, so the same person can be in more than one group.

On the month page, arrow keys move the selection and the number keys set that day. `+` and `-` nudge the count. The highest count for one person on one day is 9.
