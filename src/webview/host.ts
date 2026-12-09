export interface HostApi {
  postMessage(msg: unknown): void;
  getState<T>(): T | undefined;
  setState<T>(state: T): void;
}

export type HostKind = 'vscode' | 'rider' | 'harness';

interface RiderBridge {
  postMessage(json: string): void;
}

declare function acquireVsCodeApi(): HostApi;

declare global {
  interface Window {
    __codeframedHost?: RiderBridge;
    __codeframedReceive?: (msg: unknown) => void;
  }
}

function riderApi(bridge: RiderBridge): HostApi {
  return {
    postMessage: (m) => bridge.postMessage(JSON.stringify(m)),
    getState: <T>() => {
      try {
        return JSON.parse(localStorage.getItem('codeframed.settings') || 'null') as T;
      } catch {
        return undefined;
      }
    },
    setState: (s) => {
      try {
        localStorage.setItem('codeframed.settings', JSON.stringify(s));
      } catch {
        /* ignore storage quota errors */
      }
    },
  };
}

function mockApi(): HostApi {
  return {
    postMessage: (m) => console.info('[harness]', m),
    getState: <T>() => {
      try {
        return JSON.parse(localStorage.getItem('codeframed.settings') || 'null') as T;
      } catch {
        return undefined;
      }
    },
    setState: (s) => {
      try {
        localStorage.setItem('codeframed.settings', JSON.stringify(s));
      } catch {
        /* ignore storage quota errors */
      }
    },
  };
}

// Allow Rider JCEF host to dispatch messages via window.__codeframedReceive(msg)
window.__codeframedReceive = (msg: unknown) => {
  window.dispatchEvent(new MessageEvent('message', { data: msg }));
};

const hasVsCode = typeof acquireVsCodeApi === 'function';
const hasRider = typeof window.__codeframedHost === 'object' && window.__codeframedHost !== null;

export const hostKind: HostKind = hasVsCode ? 'vscode' : hasRider ? 'rider' : 'harness';
export const inVsCode = hasVsCode;
export const inHost = hasVsCode || hasRider;
export const host: HostApi = hasVsCode
  ? acquireVsCodeApi()
  : hasRider
    ? riderApi(window.__codeframedHost!)
    : mockApi();
