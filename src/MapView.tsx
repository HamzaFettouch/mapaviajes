import React, { forwardRef, useImperativeHandle, useRef } from 'react';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { buildMapHtml } from './mapHtml';

export interface MapHandle {
  setFog: (geojson: object) => void;
  setVisited: (geojson: object) => void;
  flyTo: (center: [number, number], zoom?: number) => void;
  setMe: (lng: number, lat: number) => void;
}

interface Props {
  onReady: () => void;
  onError?: (msg: string) => void;
}

const HTML = buildMapHtml();

export const MapView = forwardRef<MapHandle, Props>(({ onReady, onError }, ref) => {
  const webRef = useRef<WebView>(null);

  function post(obj: object) {
    const js = `window.__handleMsg(${JSON.stringify(obj)}); true;`;
    webRef.current?.injectJavaScript(js);
  }

  useImperativeHandle(ref, () => ({
    setFog: (geojson) => post({ type: 'fog', data: geojson }),
    setVisited: (geojson) => post({ type: 'visited', data: geojson }),
    flyTo: (center, zoom) => post({ type: 'flyTo', center, zoom }),
    setMe: (lng, lat) => post({ type: 'me', lng, lat }),
  }));

  function handleMessage(e: WebViewMessageEvent) {
    try {
      const msg = JSON.parse(e.nativeEvent.data);
      if (msg.type === 'ready') onReady();
      else if (msg.type === 'error') onError?.(msg.message);
    } catch {
      // ignorar
    }
  }

  return (
    <WebView
      ref={webRef}
      originWhitelist={['*']}
      source={{ html: HTML }}
      onMessage={handleMessage}
      javaScriptEnabled
      domStorageEnabled
      style={{ flex: 1, backgroundColor: '#0a0f1e' }}
      // En Android mejora el rendimiento del canvas WebGL.
      androidLayerType="hardware"
    />
  );
});
