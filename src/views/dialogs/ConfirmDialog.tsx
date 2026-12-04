import { useStore } from '../../state/store';
import { Modal } from '../../components/Modal';
import { Icon } from '../../components/Icon';

export function ConfirmDialog({ mode }: { mode: 'confirm-new' | 'confirm-clear' }) {
  const confirmNewIdea = useStore((state) => state.confirmNewIdea);
  const clearSaved = useStore((state) => state.clearSaved);
  const openDialog = useStore((state) => state.openDialog);
  const closeDialog = useStore((state) => state.closeDialog);

  if (mode === 'confirm-new') {
    return (
      <Modal
        open
        eyebrow="NEW ROUTE / 重新构想"
        title="先保留这条路，再想下一条。"
        onClose={closeDialog}
        foot={(
          <>
            <span className="foot-note">当前路线仍保存在本机，直到你确认进入一条新路线。</span>
            <button className="btn btn-ghost" type="button" onClick={closeDialog}>留在这里</button>
            <button className="btn btn-primary" type="button" onClick={confirmNewIdea}>回到首页</button>
          </>
        )}
      >
        <p className="modal-lede">回到首页只会暂时离开当前路线，不会删除任何任务或复盘。想长期保留这两条路线，请先在“数据”里导出备份——本轮只支持一条活跃路线。</p>
        <div className="modal-note">
          <strong>不会发生什么</strong>
          <span>不会清空已完成任务，不会删除复盘与修订。只有你生成并进入一条新路线时，当前路线才会被替换。</span>
        </div>
        <button className="mini-link" type="button" onClick={() => openDialog({ type: 'export' })}><Icon name="export" size={13} /> 先导出当前路线 →</button>
      </Modal>
    );
  }

  return (
    <Modal
      open
      eyebrow="DANGER / 清除数据"
      title="这一步不可撤销。"
      onClose={closeDialog}
      foot={(
        <>
          <span className="foot-note">建议先导出备份。</span>
          <button className="btn btn-ghost" type="button" onClick={closeDialog}>取消</button>
          <button className="btn danger-btn" type="button" onClick={clearSaved}>确认清除</button>
        </>
      )}
    >
      <p className="modal-lede">将删除当前路线、全部任务完成记录、复盘、修订日志与 AI 缓存。清除后无法从页面内恢复。</p>
      <div className="modal-note danger-note">
        <strong>删除范围</strong>
        <span>tupu.route.v2 · tupu.backup.v2 · tupu.ai.v1 缓存。导出文件不受影响。</span>
      </div>
      <button className="mini-link" type="button" onClick={() => openDialog({ type: 'export' })}><Icon name="export" size={13} /> 先导出备份 →</button>
    </Modal>
  );
}
