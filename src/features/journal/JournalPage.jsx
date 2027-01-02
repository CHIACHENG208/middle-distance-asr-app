import { useMemo, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Download } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useApp } from '../../contexts/AppContext';
import GlassTabs from '../../components/common/GlassTabs';
import TextTabs from '../../components/common/TextTabs';
import { todayTaipei } from '../../utils/taipeiDate';
import { useCopy } from '../site-copy/useCopy';
import GroupTabs from '../team-first/GroupTabs';
import ExportPreview from './ExportPreview';
import ManageView from './ManageView';
import { groupOf } from './journalModel';
import { DEFAULT_OPTIONS, PersonReport, SPANS, TeamReport, defaultAt, rangeOf } from './reportKinds';
import { Loading, PeriodNav, mainBtn } from './journalBits';
import { useJournalData } from './useJournalData';

const TABS = [{ id: 'manage', label: '管理' }, { id: 'team', label: '團隊一週' }, { id: 'analysis', label: '團隊分析' }];
const DATE = /^\d{4}-\d{2}-\d{2}$/;

// 日誌：先看全隊每週填得怎麼樣，點選手才進他的那一本
export default function JournalPage() {
  const { athletes, trainingGroups, coachProfile } = useApp();
  const t = useCopy();
  const [params, setParams] = useSearchParams();
  const today = todayTaipei();
  const [options, setOptions] = useState(DEFAULT_OPTIONS);
  const [job, setJob] = useState(null);

  const tab = TABS.some((x) => x.id === params.get('tab')) ? params.get('tab') : 'manage';
  const span = SPANS.some((x) => x.id === params.get('span')) ? params.get('span') : 'week';
  const at = DATE.test(params.get('at') || '') && params.get('at') <= today ? params.get('at') : defaultAt(today);
  const group = trainingGroups.some((g) => g.id === params.get('group')) ? params.get('group') : 'all';
  const who = athletes.find((a) => a.id === params.get('who')) || null;
  const people = useMemo(() => {
    const order = new Map(trainingGroups.map((g, i) => [g.id, i]));
    return athletes.filter((a) => group === 'all' || groupOf(a) === group).sort((a, b) => (order.get(groupOf(a)) ?? 99) - (order.get(groupOf(b)) ?? 99));
  }, [athletes, trainingGroups, group]);
  const title = group === 'all' ? '全隊' : trainingGroups.find((g) => g.id === group)?.name || '';

  const change = (patch, replace = true) => setParams((prev) => {
    const next = new URLSearchParams(prev);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    return next;
  }, { replace });

  if (coachProfile?.role === 'physio') return <p className="field-sheet p-4 text-base text-ink">日誌裡有選手寫給教練的話，目前只有教練看得到。</p>;

  const preview = job && <ExportPreview job={job} options={options} onOptions={setOptions} onClose={() => setJob(null)} />;

  if (who) {
    return (
      <>
        {preview}
        <PersonView
          athlete={who} people={people.some((a) => a.id === who.id) ? people : athletes} span={span} at={at} today={today}
          onBack={() => change({ who: '' }, false)} onSwitch={(id) => change({ who: id })} onSpan={(id) => change({ span: id })} onAt={(d) => change({ at: d })}
          onOpen={(patch) => change(patch, false)} onExport={(file) => setJob({ kind: span, file, at, athletes: [who], title })}
        />
      </>
    );
  }

  return (
    <div className="space-y-4">
      {preview}
      <h1 className="text-xl font-black text-ink">{t('coach.nav.journal')}</h1>
      <TextTabs label="日誌" items={TABS} value={tab} onChange={(id) => change({ tab: id })} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <GroupTabs groups={trainingGroups} value={group} onChange={(id) => change({ group: id === 'all' ? '' : id })} countOf={(id) => athletes.filter((a) => id === 'all' || groupOf(a) === id).length} />
        <div className="flex flex-wrap items-center gap-3">
          {tab === 'manage' && <GlassTabs guide="journalspan" label="看多長" items={SPANS} value={span} onChange={(id) => change({ span: id })} />}
          <PeriodNav span={tab === 'manage' ? span : 'week'} at={at} today={today} onChange={(d) => change({ at: d })} />
          {tab !== 'manage' && <ExportButtons onExport={(file) => setJob({ kind: tab, file, at, athletes: people, title })} />}
        </div>
      </div>
      {tab === 'manage'
        ? <ManageView key={span} people={people} span={span} at={at} title={title} options={options} onOptions={setOptions} onOpen={(id, d, as = span) => change({ who: id, at: d, span: as }, false)} onExport={setJob} />
        : <TeamView kind={tab} people={people} at={at} title={title} onOpen={(id) => change({ who: id, span: 'week', at }, false)} />}
    </div>
  );
}

const ExportButtons = ({ onExport }) => (
  <div data-guide="journalexport" className="flex gap-2">
    <button type="button" onClick={() => onExport('pdf')} className={mainBtn}>PDF</button>
    <button type="button" onClick={() => onExport('xlsx')} className="tint-btn inline-flex h-11 items-center gap-2 rounded-xs px-4 text-sm font-bold text-ink"><Download className="h-4 w-4" />Excel</button>
  </div>
);

function TeamView({ kind, people, at, title, onOpen }) {
  const { trainingGroups } = useApp();
  const data = useJournalData({ ...rangeOf(kind, at), remember: true });
  if (!data.ready) return <Loading data={data} />;
  if (!people.length) return <p className="field-sheet p-10 text-center text-base text-muted">這一組還沒有選手</p>;
  return (
    <div data-guide="journalteam" className="field-sheet p-4 sm:p-6"><TeamReport kind={kind} ctx={data.ctx} athletes={people} at={at} groups={trainingGroups} title={title} body onOpen={onOpen} /></div>
  );
}

function PersonView({ athlete, people, span, at, today, onBack, onSwitch, onSpan, onAt, onOpen, onExport }) {
  const { trainingGroups, competitionResults } = useApp();
  const data = useJournalData({ ...rangeOf(span, at), athlete, remember: true });
  const i = people.findIndex((a) => a.id === athlete.id);
  const step = (n) => onSwitch(people[(i + n + people.length) % people.length].id);
  return (
    <div className="space-y-4">
      <div data-guide="focus" data-guide-bar="top" className="no-print sticky top-0 z-30">
        <div className="liquid-glass relative flex items-center gap-1 rounded-full p-1">
          <button type="button" onClick={onBack} className="btn-sub inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-bold text-ink hover:bg-ink/5"><ArrowLeft className="h-4 w-4" />回全隊</button>
          <button type="button" aria-label="上一位選手" onClick={() => step(-1)} className="icon-btn ml-auto flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink hover:bg-ink/5"><ChevronLeft className="h-5 w-5" /></button>
          <select aria-label="換選手" value={athlete.id} onChange={(e) => onSwitch(e.target.value)} className="h-11 min-w-0 max-w-[15rem] flex-1 rounded-full bg-transparent text-center text-base font-bold text-ink outline-none">
            {people.map((a) => <option key={a.id} value={a.id}>{a.name} {a.mainEvent}</option>)}
          </select>
          <button type="button" aria-label="下一位選手" onClick={() => step(1)} className="icon-btn mr-auto flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink hover:bg-ink/5"><ChevronRight className="h-5 w-5" /></button>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <GlassTabs guide="journalspan" label="看多長" items={SPANS} value={span} onChange={onSpan} />
        <div className="order-last sm:order-none"><PeriodNav span={span} at={at} today={today} onChange={onAt} /></div>
        <ExportButtons onExport={onExport} />
      </div>
      {data.noteMissing && <p role="status" className="field-sheet bg-sand-tint p-4 text-base text-ink">資料庫還沒更新，選手寫的話和幾點寫的要更新後才看得到。</p>}
      {!data.ready ? <Loading data={data} /> : (
        <div data-guide="journalperson" className="field-sheet p-4 sm:p-6">
          <PersonReport kind={span} ctx={data.ctx} athlete={athlete} at={at} groups={trainingGroups} results={competitionResults} {...(span === 'season' ? { onOpenMonth: (d) => onOpen({ span: 'month', at: d }) } : { showWrote: true })} {...(span === 'month' ? { onOpenWeek: (d) => onOpen({ span: 'week', at: d > today ? today : d }) } : {})} />
        </div>
      )}
    </div>
  );
}
