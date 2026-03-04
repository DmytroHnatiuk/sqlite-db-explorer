import { useEffect, useRef } from 'react';
import type { ExtensionMessage, WebviewMessage } from '../shared/messages';

declare function acquireVsCodeApi(): {
  postMessage(message: unknown): void;
  getState(): unknown;
  setState(state: unknown): void;
};

const vscode = acquireVsCodeApi();

type MessageHandler = (message: ExtensionMessage) => void;
const handlers = new Set<MessageHandler>();

window.addEventListener('message', (event) => {
  const message = event.data as ExtensionMessage;
  handlers.forEach(h => h(message));
});

export function useExtensionMessage(handler: MessageHandler): void {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    const h: MessageHandler = (msg) => handlerRef.current(msg);
    handlers.add(h);
    return () => { handlers.delete(h); };
  }, []);
}

let requestCounter = 0;
export function sendMessage(message: WebviewMessage): void {
  vscode.postMessage(message);
}

export function generateRequestId(): string {
  return `req_${Date.now()}_${++requestCounter}`;
}
