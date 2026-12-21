import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, Eye, FileImage, ShieldAlert, Trash2, X } from 'lucide-react';
import type { IncidentLogEntry } from '../types/accident';

interface LogGroup {
  groupKey: string;
  items: IncidentLogEntry[];
  latestAt: string;
}

function stripExtension(name: string): string {
  return name.replace(/\.(jpg|jpeg|png|webp|bmp|mp4|avi|mov|webm|mkv|m4v)$/i, '');
}

function getClassColor(label: string): string {
  const lower = label.toLowerCase();
  if (lower.includes('severe') || lower.includes('berat')) return 'text-red-400';
  if (lower.includes('moderate') || lower.includes('sedang')) return 'text-orange-400';
  if (lower.includes('mild') || lower.includes('ringan')) return 'text-yellow-400';
  return 'text-red-400';
}

type PendingDeleteAction =
  | { type: 'clear_all' }
  | { type: 'delete_group'; groupKey: string }
  | { type: 'delete_log'; id: string };

interface IncidentLogsPageProps {
  incidents: IncidentLogEntry[];
  onDeleteIncident: (id: string) => void;
  onDeleteVideoGroup: (videoName: string) => void;
  onClearAll: () => void;
}

export function IncidentLogsPage({
  incidents,
  onDeleteIncident,
  onDeleteVideoGroup,
  onClearAll,
}: IncidentLogsPageProps) {
  const groups = useMemo<LogGroup[]>(() => {
    const map = new Map<string, IncidentLogEntry[]>();
    for (const item of incidents) {
      const key = item.videoName || 'traffic_photo.jpg';
      const list = map.get(key);
      if (list) {
        list.push(item);
      } else {
        map.set(key, [item]);
      }
    }

    const result: LogGroup[] = [];
    for (const [groupKey, items] of map.entries()) {
      const sorted = [...items].sort(
        (a, b) => new Date(b.detectedAtIso).getTime() - new Date(a.detectedAtIso).getTime()
      );
      result.push({
        groupKey,
        items: sorted,
        latestAt: sorted[0].detectedAtFormatted,
      });
    }

    return result.sort(
      (a, b) =>
        new Date(b.items[0].detectedAtIso).getTime() -
        new Date(a.items[0].detectedAtIso).getTime()
    );
  }, [incidents]);

  const [selectedKey, setSelectedKey] = useState<string | null>(groups[0]?.groupKey ?? null);
  const [previewIncident, setPreviewIncident] = useState<IncidentLogEntry | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingDeleteAction | null>(null);

  useEffect(() => {
    if (groups.length === 0) {
      setSelectedKey(null);
      return;
    }
    if (!selectedKey || !groups.some((g) => g.groupKey === selectedKey)) {
      setSelectedKey(groups[0].groupKey);
    }
  }, [groups, selectedKey]);

  useEffect(() => {
    if (!previewIncident && !pendingConfirm) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPreviewIncident(null);
        setPendingConfirm(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewIncident, pendingConfirm]);

  const selectedGroup = useMemo(
    () => groups.find((g) => g.groupKey === selectedKey) ?? groups[0] ?? null,
    [groups, selectedKey]
  );

  const confirmMessage = useMemo(() => {
    if (!pendingConfirm) return '';
    if (pendingConfirm.type === 'clear_all') {
      return 'Yakin ingin menghapus semua log insiden?';
    }
    if (pendingConfirm.type === 'delete_group') {
      return 'Yakin ingin menghapus log untuk foto ini?';
    }
    return 'Yakin ingin menghapus entri log ini?';
  }, [pendingConfirm]);

  const handleConfirmDelete = () => {
    if (!pendingConfirm) return;
    if (pendingConfirm.type === 'clear_all') {
      onClearAll();
    } else if (pendingConfirm.type === 'delete_group') {
      onDeleteVideoGroup(pendingConfirm.groupKey);
    } else {
      onDeleteIncident(pendingConfirm.id);
    }
    setPendingConfirm(null);
  };

  return (
    <section aria-label="Incident Log Page" className="space-y-6 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <h1 className="text-xl font-bold tracking-tight text-white">Incident Log</h1>

        {incidents.length > 0 && (
          <button
            type="button"
            onClick={() => setPendingConfirm({ type: 'clear_all' })}
            className="inline-flex items-center rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2 text-xs font-medium text-red-300 hover:bg-red-500/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Hapus Semua Log
          </button>
        )}
      </div>

      {groups.length === 0 || !selectedGroup ? (
        <div className="rounded-xl border border-slate-800 bg-[#111827] px-6 py-20 text-center">
          <p className="text-base font-medium text-slate-200">Belum ada log deteksi</p>
          <p className="mx-auto mt-2 max-w-md text-xs text-slate-400">
            Unggah foto untuk menjalankan deteksi YOLOv8. Hasil yang terdeteksi akan otomatis
            dicatat di sini.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[320px_1fr] items-start">
          <aside className="rounded-xl border border-slate-800 bg-[#111827] overflow-hidden">
            <div className="border-b border-slate-800 bg-[#0D131F] px-4 py-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Daftar Foto
              </h2>
            </div>

            <div className="divide-y divide-slate-800/80 max-h-[70vh] overflow-y-auto">
              {groups.map((group) => {
                const isSelected = group.groupKey === selectedGroup.groupKey;
                return (
                  <button
                    key={group.groupKey}
                    type="button"
                    onClick={() => setSelectedKey(group.groupKey)}
                    className={`flex w-full items-start gap-3 p-3.5 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-red-500/10 text-white'
                        : 'hover:bg-slate-900/60 text-slate-300'
                    }`}
                  >
                    <FileImage
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        isSelected ? 'text-red-400' : 'text-slate-500'
                      }`}
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-semibold text-slate-100">
                          {stripExtension(group.groupKey)}
                        </span>
                        <span
                          className={`font-mono text-[11px] tabular-nums shrink-0 ${
                            isSelected ? 'text-red-300 font-semibold' : 'text-slate-400'
                          }`}
                        >
                          {group.items.length} log
                        </span>
                      </div>
                      <div className="font-mono text-[10px] tabular-nums text-slate-500">
                        {group.latestAt}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#111827] px-5 py-4">
              <div className="flex items-center gap-2 min-w-0">
                <FileImage className="h-4 w-4 text-red-400 shrink-0" />
                <h2 className="truncate text-base font-semibold text-slate-100">
                  {stripExtension(selectedGroup.groupKey)}
                </h2>
              </div>

              <button
                type="button"
                onClick={() =>
                  setPendingConfirm({ type: 'delete_group', groupKey: selectedGroup.groupKey })
                }
                className="inline-flex items-center rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 py-1.5 text-xs font-medium text-red-400 hover:bg-slate-700 transition-colors cursor-pointer"
              >
                Hapus Log Foto Ini
              </button>
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#111827]">
              <div className="divide-y divide-slate-800/80">
                {selectedGroup.items.map((inc) => (
                  <div
                    key={inc.id}
                    className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 hover:bg-slate-900/40 transition-colors"
                  >
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 flex-1 min-w-0">
                      <div className="min-w-0 space-y-1">
                        <div className="text-[11px] uppercase tracking-wider text-slate-500">
                          Tanggal
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-slate-200 tabular-nums min-w-0">
                          <Calendar className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{inc.detectedAtFormatted}</span>
                        </div>
                      </div>

                      <div className="min-w-0 space-y-1">
                        <div className="text-[11px] uppercase tracking-wider text-slate-500">
                          Class
                        </div>
                        <div
                          className={`flex items-center gap-1.5 font-mono text-xs font-semibold uppercase ${getClassColor(
                            inc.className
                          )}`}
                        >
                          <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                          <span>{inc.className}</span>
                        </div>
                      </div>

                      <div className="min-w-0 space-y-1">
                        <div className="text-[11px] uppercase tracking-wider text-slate-500">
                          Confidence
                        </div>
                        <div className="font-mono text-xs font-semibold text-slate-200 tabular-nums">
                          {(inc.confidence * 100).toFixed(1)}%
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPreviewIncident(inc)}
                        aria-label="Lihat snapshot"
                        title="Lihat Snapshot"
                        className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-sky-400 transition-colors cursor-pointer"
                      >
                        <Eye className="h-4 w-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setPendingConfirm({ type: 'delete_log', id: inc.id })}
                        aria-label="Hapus log ini"
                        title="Hapus Log"
                        className="rounded-lg p-2 text-slate-500 hover:bg-slate-800 hover:text-red-400 transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {pendingConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi Hapus"
          onClick={() => setPendingConfirm(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-xl border border-slate-700 bg-[#111827] p-6 shadow-2xl"
          >
            <h3 className="text-sm font-semibold text-white">Konfirmasi Tindakan</h3>
            <p className="mt-2 text-xs text-slate-300 leading-relaxed">{confirmMessage}</p>

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="rounded-lg border border-slate-600 bg-slate-800 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors cursor-pointer"
              >
                Ya
              </button>
              <button
                type="button"
                onClick={() => setPendingConfirm(null)}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-medium text-white hover:bg-red-500 transition-colors cursor-pointer"
              >
                Batal
              </button>
            </div>
          </div>
        </div>
      )}

      {previewIncident && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Snapshot Preview"
          onClick={() => setPreviewIncident(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl overflow-hidden rounded-xl border border-slate-700 bg-[#111827] shadow-2xl"
          >
            <div className="flex items-center justify-between gap-4 border-b border-slate-800 px-5 py-3.5">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span
                  className={`font-mono font-semibold uppercase ${getClassColor(
                    previewIncident.className
                  )}`}
                >
                  {previewIncident.className} {(previewIncident.confidence * 100).toFixed(1)}%
                </span>
                <span className="text-slate-600">·</span>
                <span className="text-slate-400 tabular-nums">
                  {previewIncident.detectedAtFormatted}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setPreviewIncident(null)}
                aria-label="Tutup snapshot"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center justify-center bg-black p-4">
              {previewIncident.snapshotDataUrl || previewIncident.highlightDataUrl ? (
                <img
                  src={previewIncident.snapshotDataUrl || previewIncident.highlightDataUrl}
                  alt={previewIncident.videoName}
                  className="max-h-[70vh] w-auto rounded-lg object-contain"
                />
              ) : (
                <div className="py-16 text-center text-xs text-slate-400">
                  Tidak ada gambar snapshot tersimpan.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
