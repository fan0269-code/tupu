import { useRef, useState } from 'react';
import { loadBackup } from '../../state/storage';
import { useStore } from '../../state/store';
import { Modal } from '../../components/Modal';
import { Icon } from '../../components/Icon';

export function ExportImportDialog() {
  const exportCurrent = useStore((state) => state.exportCurrent);
  const importCurrent = useStore((state) => state.importCurrent);
  const showToast = useStore((state) => state.showToast);
  const closeDialog = useStore((state) => state.closeDialog);
  const openDialog = useStore((state) => state.openDialog);
  const [exported] = useState(() => exportCurrent());
  const [importText, setImportText] = useState('');
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(exported);
      showToast('路线 JSON 已复制。');
    } catch {
      showToast('浏览器拒绝剪贴板写入，请手动全选复制。', 'warn');
    }
  };

  const download = () => {
    const blob = new Blob([exported], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `tupu-route-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const readFile = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    setImportText(text);
    setError('');
  };

  return (
    <Modal
      open
      wide
      eyebrow="DATA / 本地数据"
      title="把路线握在自己手里。"
      onClose={closeDialog}
      foot={(
        <>
          <span className="foot-note">导出包含路线、完成记录、复盘与修订；永远不包含 API 密钥。</span>
          <button className="btn btn-ghost" type="button" onClick={closeDialog}>关闭</button>
        </>
      )}
    >
      <div className="export-grid">
        <section>
          <div className="side-head">
            <span className="side-kicker">EXPORT / 导出</span>
            <span className="side-live">JSON</span>
          </div>
          <p className="modal-lede">先备份再清除或导入。复制或下载的是一份可读 JSON，可用于迁移或救回数据。</p>
          <textarea className="modal-textarea export-box" readOnly value={exported} rows={9} aria-label="导出数据" onFocus={(event) => event.target.select()} />
          <div className="export-actions">
            <button className="btn btn-primary btn-sm" type="button" onClick={() => void copy()}><Icon name="export" size={14} /> 复制 JSON</button>
            <button className="btn btn-ghost btn-sm" type="button" onClick={download}>下载文件</button>
          </div>
        </section>

        <section>
          <div className="side-head">
            <span className="side-kicker">IMPORT / 导入</span>
            <span className="side-live">V1 或 V2</span>
          </div>
          <p className="modal-lede">粘贴 JSON 或选择文件。导入前会校验结构；失败时不会改变当前数据。</p>
          <textarea
            className="modal-textarea export-box"
            rows={9}
            value={importText}
            onChange={(event) => { setImportText(event.target.value); setError(''); }}
            placeholder="粘贴导出的 JSON…"
            aria-label="导入数据"
          />
          <input ref={fileRef} className="sr-only" type="file" accept="application/json,.json" onChange={(event) => void readFile(event.target.files?.[0])} />
          <div className="export-actions">
            <button className="btn btn-ghost btn-sm" type="button" onClick={() => fileRef.current?.click()}>选择文件</button>
            <button
              className="btn btn-primary btn-sm"
              type="button"
              onClick={() => {
                if (!importText.trim()) {
                  setError('先粘贴 JSON 或选择文件。');
                  return;
                }
                const confirmed = window.confirm('导入会替换当前路线、复盘和修订记录。建议先点「下载 JSON」备份。确定替换？');
                if (!confirmed) return;
                const result = importCurrent(importText);
                if (!result.ok) setError(result.error || '导入失败，当前数据未改变。');
                else setError('');
              }}
            >
              导入并替换
            </button>
            {loadBackup() ? (
              <button
                className="btn btn-ghost btn-sm"
                type="button"
                onClick={() => {
                  const backup = loadBackup();
                  if (!backup) return;
                  const confirmed = window.confirm('恢复本机备份会替换当前数据。确定恢复？');
                  if (!confirmed) return;
                  const result = importCurrent(backup);
                  if (!result.ok) setError(result.error || '备份无法恢复，当前数据未改变。');
                }}
              >
                恢复本机备份
              </button>
            ) : null}
          </div>
          <p className="form-error" role="alert">{error}</p>
        </section>
      </div>

      <div className="danger-zone">
        <div>
          <strong>清除本机数据</strong>
          <span>删除当前路线、复盘、修订与 AI 缓存。此操作需要二次确认，且不可撤销。</span>
        </div>
        <button className="btn btn-ghost btn-sm danger-btn" type="button" onClick={() => openDialog({ type: 'confirm-clear' })}><Icon name="trash" size={14} /> 清除数据</button>
      </div>
    </Modal>
  );
}
