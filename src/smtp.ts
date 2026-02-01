import {
  SMTPServer,
  SMTPServerSession,
  SMTPServerAuthentication,
  SMTPServerAuthenticationResponse,
} from "smtp-server";
import { simpleParser, AddressObject } from "mailparser";
import { sendViaGmail } from "./gmail";
import { getSenderToken, upsertRefreshToken } from "./db";

type RelaySession = SMTPServerSession & {
  auth?: {
    email: string;
    refreshToken: string;
  };
};

async function streamToBuffer(stream: NodeJS.ReadableStream): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

export function createSmtpServer(): SMTPServer {
  return new SMTPServer({
    authOptional: false,
    allowInsecureAuth: true,
    disabledCommands: ["STARTTLS"],
    onAuth: async (
      auth: SMTPServerAuthentication,
      session: SMTPServerSession,
      callback: (
        err: Error | null,
        response?: SMTPServerAuthenticationResponse
      ) => void
    ) => {
      try {
        if (!auth.username || !auth.password) {
          callback(new Error("SMTP auth requires username and password"));
          return;
        }

        const relaySession = session as RelaySession;
        relaySession.auth = {
          email: auth.username,
          refreshToken: auth.password,
        };

        await upsertRefreshToken(auth.username, auth.password);

        callback(null, { user: auth.username });
      } catch (error) {
        callback(error as Error);
      }
    },
    onData: async (
      stream: NodeJS.ReadableStream,
      session: SMTPServerSession,
      callback: (err?: Error | null) => void
    ) => {
      const relaySession = session as RelaySession;
      try {
        if (!relaySession.auth) {
          callback(new Error("Missing SMTP auth"));
          return;
        }

        const rawMessage = await streamToBuffer(stream);
        const parsed = await simpleParser(rawMessage);

        const fromAddress = parsed.from?.value?.[0]?.address ?? "";
        const toObjects: AddressObject[] = Array.isArray(parsed.to)
          ? parsed.to
          : parsed.to
          ? [parsed.to]
          : [];
        const toAddress = toObjects.flatMap((entry) =>
          entry.value.map((address) => address.address)
        );

        if (!fromAddress) {
          callback(new Error("Email is missing a From header"));
          return;
        }

        if (fromAddress.toLowerCase() !== relaySession.auth.email.toLowerCase()) {
          callback(
            new Error(
              `From header (${fromAddress}) must match auth user (${relaySession.auth.email})`
            )
          );
          return;
        }

        const tokenRecord = await getSenderToken(relaySession.auth.email);
        const refreshToken =
          tokenRecord?.refresh_token ?? relaySession.auth.refreshToken;

        await sendViaGmail({
          senderEmail: relaySession.auth.email,
          refreshToken,
          rawMessage,
        });

        console.log(
          `Email sent: from=${fromAddress} to=${toAddress.join(", ")}`
        );
        callback();
      } catch (error) {
        console.error("Failed to send email via Gmail API", error);
        callback(error as Error);
      }
    },
  });
}
