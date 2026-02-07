const INJECT_SOURCE = "dwg-inject";
const CONTENT_SOURCE = "dwg-content";

injectScript();

window.addEventListener("message", (event) => {
  if (event.source !== window) return;
  const data = event.data;
  if (!data || data.source !== INJECT_SOURCE) return;

  if (data.type === "tx_request") {
    chrome.runtime.sendMessage({
      type: "tx_request",
      id: data.id,
      origin: window.location.origin,
      chainId: data.chainId,
      to: data.to,
      method: data.method,
      params: data.params
    });
  }
});

chrome.runtime.onMessage.addListener((message) => {
  if (message?.type === "tx_decision") {
    window.postMessage(
      {
        source: CONTENT_SOURCE,
        type: "tx_decision",
        id: message.id,
        approved: message.approved,
        reason: message.reason
      },
      "*"
    );
  }
});

function injectScript() {
  const script = document.createElement("script");
  script.src = chrome.runtime.getURL("inject.js");
  script.type = "module";
  script.onload = () => {
    script.remove();
  };
  (document.head || document.documentElement).appendChild(script);
}
