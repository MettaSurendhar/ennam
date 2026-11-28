import React from "react";
import ReactDOM from "react-dom/client";
import "./styles.css";

function App(): React.ReactElement {
  return (
    <main className="placeholder">
      <p className="eyebrow">Ennam</p>
      <h1>Say it in Tamil. Present it in English.</h1>
      <p>Open the app without API keys. Your talk can start here.</p>
    </main>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
