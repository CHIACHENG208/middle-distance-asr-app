import React from 'react';

export default function AthleteRegisterForm({
  newAth,
  setNewAth,
  trainingGroups,
  registerGroupEvents,
  onGroupChange,
  submitting,
  onCancel,
  onSubmit,
}) {
  return (
    <form onSubmit={onSubmit} className="space-y-3 text-sm">
      <div className="text-xs font-bold text-muted">
        建立新選手個人檔案（將同步寫入球隊雲端名單）
      </div>

      <div className="grid grid-cols-2 gap-2">
        <input
          required
          placeholder="姓名（例如：王小明）"
          value={newAth.name}
          onChange={(e) => setNewAth({ ...newAth, name: e.target.value })}
          className="h-10 px-3 border border-line bg-surface text-ink rounded-xs outline-none focus:border-track"
        />
        <select
          value={newAth.groupId}
          onChange={(e) => onGroupChange(e.target.value)}
          className="h-10 px-2.5 border border-line rounded-xs bg-surface font-bold text-ink"
        >
          {trainingGroups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <select
          value={newAth.grade}
          onChange={(e) => {
            const g = e.target.value;
            setNewAth({
              ...newAth,
              grade: g,
              age: g === '國一' ? 13 : g === '國三' ? 15 : 14,
            });
          }}
          className="h-10 px-2 border border-line rounded-xs bg-surface text-ink font-semibold"
        >
          <option value="國一">國一</option>
          <option value="國二">國二</option>
          <option value="國三">國三</option>
        </select>
        <select
          value={newAth.sex}
          onChange={(e) => setNewAth({ ...newAth, sex: e.target.value })}
          className="h-10 px-2 border border-line rounded-xs bg-surface text-ink font-semibold"
        >
          <option value="male">男</option>
          <option value="female">女</option>
        </select>
        <select
          value={newAth.mainEvent}
          onChange={(e) => setNewAth({ ...newAth, mainEvent: e.target.value })}
          className="h-10 px-2 border border-line rounded-xs bg-surface text-ink font-semibold"
        >
          {registerGroupEvents.map((ev) => (
            <option key={ev} value={ev}>
              {ev}
            </option>
          ))}
        </select>
      </div>

      {newAth.groupId === 'distance' ? (
        <div className="grid grid-cols-2 gap-2">
          <input
            placeholder="1500m 最佳 (如 5:10)"
            value={newAth.pb1500m}
            onChange={(e) => setNewAth({ ...newAth, pb1500m: e.target.value })}
            className="h-10 px-3 border border-line bg-surface text-ink font-mono rounded-xs outline-none focus:border-track"
          />
          <input
            placeholder="3000m 最佳 (如 11:30)"
            value={newAth.pb3000m}
            onChange={(e) => setNewAth({ ...newAth, pb3000m: e.target.value })}
            className="h-10 px-3 border border-line bg-surface text-ink font-mono rounded-xs outline-none focus:border-track"
          />
        </div>
      ) : (
        <input
          placeholder={
            newAth.groupId === 'jumps'
              ? `${newAth.mainEvent} 個人最佳（例如 6.10m / 1.75m）`
              : `${newAth.mainEvent} 個人最佳（例如 11.80 / 24.20）`
          }
          value={newAth.specialtyMark}
          onChange={(e) => setNewAth({ ...newAth, specialtyMark: e.target.value })}
          className="w-full h-10 px-3 border border-line bg-surface text-ink font-mono rounded-xs outline-none focus:border-track"
        />
      )}

      <div className="flex gap-2 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="w-1/3 h-10 border border-line rounded-xs font-bold text-ink bg-surface hover:bg-subtle"
        >
          返回
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="w-2/3 h-10 bg-track text-white rounded-xs font-extrabold hover:bg-track-dark disabled:opacity-50"
        >
          {submitting ? '建立中...' : '建立資料並開始'}
        </button>
      </div>
    </form>
  );
}
