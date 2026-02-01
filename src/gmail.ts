import { google } from "googleapis";
import { config } from "./config";
import { updateAccessToken } from "./db";

function toBase64Url(buffer: Buffer): string {
  return buffer
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

export async function sendViaGmail(params: {
  senderEmail: string;
  refreshToken: string;
  rawMessage: Buffer;
}): Promise<{ id: string | undefined }> {
  const oauth2Client = new google.auth.OAuth2(
    config.googleClientId,
    config.googleClientSecret,
    config.googleRedirectUri
  );

  oauth2Client.setCredentials({ refresh_token: params.refreshToken });

  const gmail = google.gmail({ version: "v1", auth: oauth2Client });

  const raw = toBase64Url(params.rawMessage);

  const response = await gmail.users.messages.send({
    userId: "me",
    requestBody: { raw },
  });

  const credentials = oauth2Client.credentials;
  const accessToken = credentials.access_token ?? undefined;
  if (accessToken) {
    await updateAccessToken(
      params.senderEmail,
      accessToken,
      credentials.expiry_date ?? undefined
    );
  }

  return { id: response.data.id ?? undefined };
}
