import ClientApp from "@/components/counter/ClientApp";

export default function Page() {
  return (
    <main>
      <noscript>
        <p style={{ padding: 24 }}>GallaVani needs JavaScript for voice input. Please enable it.</p>
      </noscript>
      <ClientApp />
    </main>
  );
}
