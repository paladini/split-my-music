import App from "./app-client.jsx";
import { getApiJson } from "./lib/api.js";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  try {
    const config = await getApiJson("/api/config");
    return <App initialConfig={config} />;
  } catch {
    return (
      <App
        initialError={{
          message: "Could not reach the Split My Music server.",
          suggestion: "Check that the server is running, then reload this page.",
        }}
      />
    );
  }
}
