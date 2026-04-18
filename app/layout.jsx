import './globals.css';

export const metadata = {
  title: 'TwinMind — Live Meeting Copilot',
  description:
    'Real-time AI meeting copilot: live transcription, contextual suggestions, and instant answers powered by Groq.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body>{children}</body>
    </html>
  );
}
