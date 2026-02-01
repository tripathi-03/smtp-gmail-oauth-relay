import nodemailer from "nodemailer";
import dotenv from "dotenv";

dotenv.config();

function getArg(index: number, name: string): string {
  const value = process.argv[index];
  if (!value) {
    throw new Error(`Missing ${name}. Usage: npm run send:test -- <to> <subject> <body>`);
  }
  return value;
}

async function main(): Promise<void> {
  const recipient = getArg(2, "recipient");
  const subject = getArg(3, "subject");
  const body = getArg(4, "body");

  const host = process.env.TEST_SMTP_HOST ?? "localhost";
  const port = Number(process.env.TEST_SMTP_PORT ?? 2525);
  const user = process.env.TEST_SMTP_USER;
  const pass = process.env.TEST_SMTP_PASS;

  if (!user || !pass) {
    throw new Error("Missing TEST_SMTP_USER or TEST_SMTP_PASS in environment.");
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: false,
    auth: {
      user,
      pass,
    },
  });

  const info = await transporter.sendMail({
    from: user,
    to: recipient,
    subject,
    text: body,
  });

  console.log(`Test email queued. messageId=${info.messageId}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
