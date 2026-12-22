import React from 'react';

const GRADE_OPTIONS = ['國一', '國二', '國三', '高一', '高二', '高三', '公開'];

export default function AthleteBasicFields({
  name,
  setName,
  groupId,
  onGroupChange,
  trainingGroups,
  grade,
  setGrade,
  mainEvent,
  setMainEvent,
  groupEventOptions,
  profileOverride,
  setProfileOverride,
  discipline,
  specialtyMetrics,
  setSpecialtyMetrics,
}) {
  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div>
          <label className="block text-xs font-semibold text-muted mb-1">姓名 *</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="輸入選手姓名"
            className="w-full h-11 px-3 rounded-xs border border-line bg-surface text-ink focus:border-track outline-none text-sm font-bold"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-muted mb-1">所屬組別</label>
          <select
            value={groupId}
            onChange={(e) => onGroupChange(e.target.value)}
            className="w-full h-11 px-2.5 rounded-xs border border-line bg-surface text-ink text-sm font-bold outline-none focus:border-track"
          >
            {trainingGroups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-muted mb-1">年級</label>
          <select
            value={grade}
            onChange={(e) => setGrade(e.target.value)}
            className="w-full h-11 px-2.5 rounded-xs border border-line bg-surface text-ink text-sm font-bold outline-none focus:border-track"
          >
            {GRADE_OPTIONS.map((g) => (
              <option key={g} value={g}>
                {g === '公開' ? '公開／校友' : g}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-muted mb-1">專項主項</label>
          <select
            value={mainEvent}
            onChange={(e) => setMainEvent(e.target.value)}
            className="w-full h-11 px-2.5 rounded-xs border border-line bg-surface text-ink text-sm font-bold outline-none focus:border-track"
          >
            {!groupEventOptions.includes(mainEvent) && <option value={mainEvent}>{mainEvent}</option>}
            {groupEventOptions.map((ev) => (
              <option key={ev} value={ev}>
                {ev}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-3">
        <div className="w-full sm:w-1/2">
          <label className="block text-xs font-semibold text-muted mb-1">選手類型</label>
          <select
            value={profileOverride}
            onChange={(e) => setProfileOverride(e.target.value)}
            className="w-full h-10 px-2.5 rounded-xs border border-line bg-surface text-ink text-xs font-bold outline-none"
          >
            <option value="auto">依 SRR 自動判定</option>
            <option value="speed">手動：速度型</option>
            <option value="hybrid">手動：均衡型</option>
            <option value="endurance">手動：耐力型</option>
          </select>
        </div>

        {groupId === 'jumps' && (
          <div className="w-full sm:w-1/2">
            <label htmlFor="athlete-takeoff-foot" className="block text-xs font-semibold text-muted mb-1">起跳腳（課表的正反腳會換成選手自己的左右腳）</label>
            <select
              id="athlete-takeoff-foot"
              value={specialtyMetrics.takeoffFoot || ''}
              onChange={(e) => setSpecialtyMetrics((prev) => ({ ...prev, takeoffFoot: e.target.value }))}
              className="w-full h-10 px-2.5 rounded-xs border border-line bg-surface text-ink text-xs font-bold outline-none"
            >
              <option value="">還沒填（會先看跳高步點存的）</option>
              <option value="left">左腳</option>
              <option value="right">右腳</option>
            </select>
          </div>
        )}

        {discipline.benchmarkFields.length > 0 && (
          <div className="p-3.5 rounded-xs bg-sand-tint border border-sand/35 space-y-2.5">
            <div className="text-xs font-extrabold text-sand">
              {discipline.label}專項基準與 1RM 槽位（用於重訓配重與專項負荷換算）
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {discipline.benchmarkFields.map((field) => (
                <div key={field.key}>
                  <label className="block text-[0.6875rem] font-semibold text-muted mb-1">
                    {field.label}
                  </label>
                  <input
                    type={field.type || 'text'}
                    step={field.step}
                    value={specialtyMetrics[field.key] ?? ''}
                    onChange={(e) =>
                      setSpecialtyMetrics((prev) => ({ ...prev, [field.key]: e.target.value }))
                    }
                    placeholder={field.placeholder}
                    className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface text-ink font-mono text-xs font-bold tabular-nums outline-none focus:border-sand"
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
