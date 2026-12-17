import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { ALWAYS_ON } from "./api/base";
import { arrive, passOn } from "./shell/oldAddress";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/app.css";
import "./styles/extras.css";
import "./styles/kumkum.css";

function show(): void {
  ReactDOM.createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}

if (ALWAYS_ON) {
  arrive();
  show();
} else {
  void passOn().then((leaving) => { if (!leaving) show(); });
}
