import { useState, useMemo, useCallback, useEffect, type JSX } from 'react';
import { sendMessage, generateRequestId, useExtensionMessage } from '../hooks/useExtension';
import '../styles/blobviewer.css';

interface BlobViewerProps {
  table: string;
  primaryKey: Record<string, unknown>;
  column: string;
  onClose: () => void;
}

type Tab = 'preview' | 'hex' | 'info';

export function BlobViewer({ table, primaryKey, column, onClose }: BlobViewerProps) {
  const [tab, setTab] = useState<Tab>('preview');
  const [blobData, setBlobData] = useState<{ data: string; size: number; mimeType: string } | null>(null);
  const [hexSearch, setHexSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useState(() => generateRequestId())[0];

  const primaryKeyJson = JSON.stringify(primaryKey);
  useEffect(() => {
    sendMessage({ type: 'getBlobData', requestId: requestIdRef, table, primaryKey, column });
  }, [table, primaryKeyJson, column, requestIdRef]); // eslint-disable-line react-hooks/exhaustive-deps

  useExtensionMessage((message) => {
    if (message.type === 'blobData' && message.requestId === requestIdRef) {
      setBlobData({ data: message.data, size: message.size, mimeType: message.mimeType });
      setLoading(false);
    }
    if (message.type === 'error' && message.requestId === requestIdRef) {
      setError(message.message);
      setLoading(false);
    }
  });

  const bytes = useMemo(() => {
    if (!blobData) return new Uint8Array(0);
    const binary = atob(blobData.data);
    const arr = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) arr[i] = binary.charCodeAt(i);
    return arr;
  }, [blobData]);

  const isImage = blobData?.mimeType.startsWith('image/') ?? false;
  const isText = blobData ? ['text/plain', 'application/json', 'application/xml'].includes(blobData.mimeType) : false;

  const textContent = useMemo(() => {
    if (!isText || bytes.length === 0) return '';
    const decoder = new TextDecoder('utf-8', { fatal: false });
    const text = decoder.decode(bytes);
    if (blobData?.mimeType === 'application/json') {
      try { return JSON.stringify(JSON.parse(text), null, 2); } catch { return text; }
    }
    return text;
  }, [isText, bytes, blobData?.mimeType]);

  const handleSave = useCallback(() => {
    const suggestedName = `${table}_${column}`;
    sendMessage({ type: 'saveBlobToFile', requestId: generateRequestId(), table, primaryKey, column, suggestedName });
  }, [table, primaryKey, column]);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.key === 'Escape') onClose();
  }, [onClose]);

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const formatSize = (size: number): string => {
    if (size < 1024) return `${size} B`;
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
    return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="blob-viewer__overlay" onClick={onClose}>
      <div className="blob-viewer__modal" onClick={e => e.stopPropagation()}>
        <div className="blob-viewer__header">
          <span className="blob-viewer__title">BLOB: {column}</span>
          <div className="blob-viewer__tabs">
            <button className={`blob-viewer__tab ${tab === 'preview' ? 'blob-viewer__tab--active' : ''}`} onClick={() => setTab('preview')}>Preview</button>
            <button className={`blob-viewer__tab ${tab === 'hex' ? 'blob-viewer__tab--active' : ''}`} onClick={() => setTab('hex')}>Hex</button>
            <button className={`blob-viewer__tab ${tab === 'info' ? 'blob-viewer__tab--active' : ''}`} onClick={() => setTab('info')}>Info</button>
          </div>
          <div className="blob-viewer__header-spacer" />
          <button className="blob-viewer__save" onClick={handleSave} disabled={loading}>Save to file</button>
          <button className="blob-viewer__close" onClick={onClose}>x</button>
        </div>

        <div className="blob-viewer__body">
          {loading && <div className="blob-viewer__loading">Loading...</div>}
          {error && <div className="blob-viewer__error">{error}</div>}

          {!loading && !error && blobData && tab === 'preview' && (
            <div className="blob-viewer__preview">
              {isImage && (
                <img
                  className="blob-viewer__image"
                  src={`data:${blobData.mimeType};base64,${blobData.data}`}
                  alt={`BLOB from ${column}`}
                />
              )}
              {isText && (
                <pre className="blob-viewer__text">{textContent}</pre>
              )}
              {!isImage && !isText && (
                <div className="blob-viewer__no-preview">
                  No preview available for {blobData.mimeType}
                  <br />
                  Use the Hex tab to inspect raw bytes
                </div>
              )}
            </div>
          )}

          {!loading && !error && blobData && tab === 'hex' && (
            <HexDump bytes={bytes} search={hexSearch} onSearchChange={setHexSearch} />
          )}

          {!loading && !error && blobData && tab === 'info' && (
            <div className="blob-viewer__info">
              <table className="blob-viewer__info-table">
                <tbody>
                  <tr><td>Column</td><td>{column}</td></tr>
                  <tr><td>Table</td><td>{table}</td></tr>
                  <tr><td>Size</td><td>{formatSize(blobData.size)} ({blobData.size.toLocaleString()} bytes)</td></tr>
                  <tr><td>MIME Type</td><td>{blobData.mimeType}</td></tr>
                  {isText && <tr><td>Encoding</td><td>UTF-8</td></tr>}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const MAX_HEX_ROWS = 4096; // 64KB visible at once

function HexDump({ bytes, search, onSearchChange }: { bytes: Uint8Array; search: string; onSearchChange: (s: string) => void }) {
  const BYTES_PER_ROW = 16;
  const totalRows = Math.ceil(bytes.length / BYTES_PER_ROW);
  const [showAll, setShowAll] = useState(false);
  const rows = showAll ? totalRows : Math.min(totalRows, MAX_HEX_ROWS);

  const searchBytes = useMemo(() => {
    if (!search) return null;
    // Try hex search first (e.g. "FF D8 FF")
    const hexClean = search.replace(/\s+/g, '');
    if (/^[0-9A-Fa-f]+$/.test(hexClean) && hexClean.length % 2 === 0) {
      const result = new Uint8Array(hexClean.length / 2);
      for (let i = 0; i < result.length; i++) {
        result[i] = parseInt(hexClean.substr(i * 2, 2), 16);
      }
      return result;
    }
    // Fall back to ASCII search
    const encoder = new TextEncoder();
    return encoder.encode(search);
  }, [search]);

  const matchPositions = useMemo(() => {
    if (!searchBytes || searchBytes.length === 0) return new Set<number>();
    const positions = new Set<number>();
    for (let i = 0; i <= bytes.length - searchBytes.length; i++) {
      let match = true;
      for (let j = 0; j < searchBytes.length; j++) {
        if (bytes[i + j] !== searchBytes[j]) { match = false; break; }
      }
      if (match) {
        for (let j = 0; j < searchBytes.length; j++) positions.add(i + j);
      }
    }
    return positions;
  }, [bytes, searchBytes]);

  return (
    <div className="blob-viewer__hex">
      <div className="blob-viewer__hex-search">
        <input
          type="text"
          placeholder="Search (hex or ASCII)..."
          value={search}
          onChange={e => onSearchChange(e.target.value)}
          className="blob-viewer__hex-search-input"
        />
        {search && <span className="blob-viewer__hex-match-count">{matchPositions.size > 0 ? `${matchPositions.size} bytes matched` : 'No matches'}</span>}
      </div>
      <div className="blob-viewer__hex-content">
        <pre className="blob-viewer__hex-pre">
          <span className="blob-viewer__hex-header">
            {'Offset    '}
            {Array.from({ length: BYTES_PER_ROW }, (_, i) => i.toString(16).toUpperCase().padStart(2, '0')).join(' ')}
            {'  ASCII\n'}
          </span>
          {Array.from({ length: rows }, (_, rowIdx) => {
            const offset = rowIdx * BYTES_PER_ROW;
            const rowBytes = bytes.subarray(offset, Math.min(offset + BYTES_PER_ROW, bytes.length));

            const offsetStr = offset.toString(16).toUpperCase().padStart(8, '0') + '  ';

            const hexParts: JSX.Element[] = [];
            const asciiParts: JSX.Element[] = [];

            for (let i = 0; i < BYTES_PER_ROW; i++) {
              if (i < rowBytes.length) {
                const byteIdx = offset + i;
                const isMatch = matchPositions.has(byteIdx);
                const hex = rowBytes[i].toString(16).toUpperCase().padStart(2, '0');
                const ascii = rowBytes[i] >= 32 && rowBytes[i] <= 126 ? String.fromCharCode(rowBytes[i]) : '.';

                hexParts.push(
                  <span key={`h${i}`} className={isMatch ? 'blob-viewer__hex-match' : ''}>
                    {hex}{i < BYTES_PER_ROW - 1 ? ' ' : ''}
                  </span>
                );
                asciiParts.push(
                  <span key={`a${i}`} className={isMatch ? 'blob-viewer__hex-match' : ''}>
                    {ascii}
                  </span>
                );
              } else {
                hexParts.push(<span key={`h${i}`}>{'   '}</span>);
                asciiParts.push(<span key={`a${i}`}>{' '}</span>);
              }
            }

            return (
              <span key={rowIdx}>
                <span className="blob-viewer__hex-offset">{offsetStr}</span>
                {hexParts}
                {'  '}
                <span className="blob-viewer__hex-ascii">{asciiParts}</span>
                {'\n'}
              </span>
            );
          })}
        </pre>
        {!showAll && totalRows > MAX_HEX_ROWS && (
          <button className="blob-viewer__hex-show-more" onClick={() => setShowAll(true)}>
            Showing {MAX_HEX_ROWS * BYTES_PER_ROW} of {bytes.length.toLocaleString()} bytes. Click to show all (may be slow for large BLOBs).
          </button>
        )}
      </div>
    </div>
  );
}
