import readline from "readline";
import { google } from "googleapis";
import dotenv from "dotenv";

dotenv.config();

const clientId = process.env.GOOGLE_CLIENT_ID;
const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
const redirectUri = process.env.GOOGLE_REDIRECT_URI;

if (!clientId || !clientSecret || !redirectUri) {
  throw new Error(
    "Missing GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, or GOOGLE_REDIRECT_URI."
  );
}

const oauth2Client = new google.auth.OAuth2(
  clientId,
  clientSecret,
  redirectUri
);

const authUrl = oauth2Client.generateAuthUrl({
  access_type: "offline",
  prompt: "consent",
  scope: ["https://www.googleapis.com/auth/gmail.send"],
});

console.log("Open this URL in your browser:\n");
console.log(authUrl);
console.log("\nPaste the code parameter from the redirected URL.");

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

rl.question("Authorization code: ", async (code) => {
  rl.close();
  const { tokens } = await oauth2Client.getToken(code.trim());
  if (!tokens.refresh_token) {
    throw new Error(
      "No refresh token returned. Ensure prompt=consent and access_type=offline."
    );
  }

  console.log("\nRefresh token:");
  console.log(tokens.refresh_token);
});
