import { Flag } from 'lucide-react';
import { TEAM_EVENT_TYPE_OPTIONS } from './calendarModel';
import { LEAVE_TYPE_OPTIONS } from './leaveModel';

const INPUT_CLS =
  'mt-1 h-11 w-full rounded-xs border border-line bg-surface px-3 text-sm font-medium text-ink';

/** 「加到這天」：停練和行程、比賽、請假三張表單；form、set 和 actions 來自 useCalendarActions */
export default function DayAddForms({ tab, onTab, form, set, actions, athletes, selectedDate, pickedCount, scopeText }) {
  return (
    <div data-guide="dayadd" className="space-y-3 border-t border-line pt-3">
      <h4 className="text-sm font-bold text-ink">加到這天<span className="ml-2 font-normal text-muted">給 {scopeText}</span></h4>

      <div className="wk-seg grid grid-cols-3 rounded-full p-1 font-bold">
        <button
          type="button"
          onClick={() => onTab('event')}
          className={`min-h-10 rounded-full text-sm ${
            tab === 'event' ? 'wk-seg-on text-ink' : 'text-muted'
          }`}
        >
          停練和行程
        </button>
        <button
          type="button"
          onClick={() => onTab('meet')}
          className={`min-h-10 rounded-full text-sm ${
            tab === 'meet' ? 'wk-seg-on text-ink' : 'text-muted'
          }`}
        >
          比賽
        </button>
        <button
          type="button"
          onClick={() => onTab('leave')}
          className={`min-h-10 rounded-full text-sm ${
            tab === 'leave' ? 'wk-seg-on text-ink' : 'text-muted'
          }`}
        >
          請假
        </button>
      </div>

      {tab === 'event' && (
        <form onSubmit={actions.addEvent} className="space-y-2">
          <label className="block font-bold text-muted">
            種類
            <select
              value={form.evCategory}
              onChange={(e) => set({ evCategory: e.target.value })}
              className={INPUT_CLS}
            >
              {TEAM_EVENT_TYPE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
              <option value="exam_week">考試週（量自動減三成）</option>
            </select>
          </label>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <label className="min-w-0 block font-bold text-muted">
              名稱
              <input
                type="text"
                value={form.evTitle}
                onChange={(e) => set({ evTitle: e.target.value })}
                placeholder="例：移地訓練"
                className={INPUT_CLS}
              />
            </label>
            <label className="block font-bold text-muted">
              到哪一天
              <input
                type="date"
                min={selectedDate}
                value={form.evEndDate}
                onChange={(e) => set({ evEndDate: e.target.value })}
                className={`${INPUT_CLS} font-mono`}
              />
            </label>
          </div>
          {form.evCategory !== 'exam_week' && (
            <label className="block font-bold text-muted">
              說明，可以不填
              <input
                type="text"
                value={form.evNote}
                onChange={(e) => set({ evNote: e.target.value })}
                placeholder="例：7:00 校門口集合"
                className={INPUT_CLS}
              />
              <span className="mt-1 block text-xs font-normal">不要寫姓名和受傷原因，請假的原因請填在「請假」</span>
            </label>
          )}
          <button
            type="submit"
            className="inline-flex min-h-11 w-full items-center justify-center gap-1 rounded-xs bg-track px-3 font-bold text-white hover:bg-track-dark"
          >
            加入行事曆
          </button>
        </form>
      )}

      {tab === 'meet' && (
        <form onSubmit={actions.addMeet} className="space-y-2">
          <label className="block font-bold text-muted">
            比賽名稱
            <input
              type="text"
              required
              value={form.meetName}
              onChange={(e) => set({ meetName: e.target.value })}
              placeholder="例：116年全中運 / 分齡賽"
              className={INPUT_CLS}
            />
          </label>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <label className="min-w-0 block font-bold text-muted">
              重要程度
              <select
                value={form.meetPriority}
                onChange={(e) => set({ meetPriority: e.target.value })}
                className={INPUT_CLS}
              >
                <option value="A">A 最重要，賽前兩週減量</option>
                <option value="B">B 練習性質，前兩天不排重的</option>
                <option value="C">C 測驗或熱身賽</option>
              </select>
            </label>
            <label className="block font-bold text-muted">
              地點
              <input
                type="text"
                value={form.meetLocation}
                onChange={(e) => set({ meetLocation: e.target.value })}
                placeholder="例：台北田徑場"
                className={INPUT_CLS}
              />
            </label>
          </div>
          <button
            type="submit"
            className="inline-flex min-h-11 w-full items-center justify-center gap-1 rounded-xs bg-track px-3 font-bold text-white hover:bg-track-dark"
          >
            <Flag className="h-3.5 w-3.5" />
            加入比賽
          </button>
        </form>
      )}

      {tab === 'leave' && (
        <form onSubmit={actions.createLeave} className="space-y-2">
          {pickedCount > 0 ? (
            <div className="rounded-xs border border-track/40 bg-track-tint px-2.5 py-2 font-bold text-ink">
              幫已選的 {pickedCount} 位選手一起登記
            </div>
          ) : (
            <label className="block font-bold text-muted">
              請假選手
              <select
                required
                value={form.leaveAthleteId}
                onChange={(e) => set({ leaveAthleteId: e.target.value })}
                className={INPUT_CLS}
              >
                <option value="">選一位</option>
                {(athletes || []).map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}（{a.grade || a.mainEvent || '隊員'}）
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <label className="min-w-0 block font-bold text-muted">
              假別
              <select
                value={form.leaveType}
                onChange={(e) => set({ leaveType: e.target.value })}
                className={INPUT_CLS}
              >
                {LEAVE_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block font-bold text-muted">
              到哪一天
              <input
                type="date"
                min={selectedDate}
                value={form.leaveEndDate}
                onChange={(e) => set({ leaveEndDate: e.target.value })}
                className={`${INPUT_CLS} font-mono`}
              />
            </label>
          </div>
          <label className="block font-bold text-muted">
            原因，可以不填
            <input
              type="text"
              value={form.leaveReason}
              onChange={(e) => set({ leaveReason: e.target.value })}
              placeholder="例：外縣市比賽"
              className={INPUT_CLS}
            />
          </label>
          <button
            type="submit"
            className="inline-flex min-h-11 w-full items-center justify-center gap-1 rounded-xs bg-ink px-3 font-bold text-white hover:opacity-90"
          >
            {pickedCount > 1
              ? `登記 ${pickedCount} 人請假`
              : '登記請假'}
          </button>
        </form>
      )}
    </div>
  );
}
