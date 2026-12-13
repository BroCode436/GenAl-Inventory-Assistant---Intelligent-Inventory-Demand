import './globals.css';

export const metadata = {
  title: 'GenAI Inventory Assistant',
  description: 'Intelligent inventory & demand planning assistant',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="antialiased bg-navy-950 text-slate-100">{children}</body>
    </html>
  );
}
