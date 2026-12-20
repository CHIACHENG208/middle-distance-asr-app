import { assertCanAccessAthlete, verifyCaller } from './_lib/verifyCaller.mjs';
import { todayTaipeiServer } from './_lib/webPushHelper.mjs';

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function normalizeDateKey(raw) {
  const s = String(raw || '').slice(0, 10);
  return DATE_RE.test(s) ? s : '';
}

function addCalendarDays(dateKey, delta) {
  const m = DATE_RE.exec(dateKey);
  if (!m) return dateKey;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

function diffCalendarDays(startKey, endKey) {
  const a = DATE_RE.exec(startKey);
  const b = DATE_RE.exec(endKey);
  if (!a || !b) return 0;
  const ta = Date.UTC(Number(a[1]), Number(a[2]) - 1, Number(a[3]));
  const tb = Date.UTC(Number(b[1]), Number(b[2]) - 1, Number(b[3]));
  return Math.max(0, Math.round((tb - ta) / 86400000));
}

function calcEwmaSnapshot(values = []) {
  const kA = 2 / (7 + 1);
  const kC = 2 / (28 + 1);
  let acute = 0;
  let chronic = 0;
  for (let i = 0; i < values.length; i += 1) {
    const v = Math.max(0, Number(values[i]) || 0);
    if (i === 0) {
      acute = v;
      chronic = v;
    } else {
      acute = v * kA + acute * (1 - kA);
      chronic = v * kC + chronic * (1 - kC);
    }
  }
  const ratio = chronic > 0 ? acute / chronic : 0;
  return {
    acute: Number(acute.toFixed(1)),
    chronic: Number(chronic.toFixed(1)),
    ratio: Number(ratio.toFixed(2)),
  };
}

/**
 * 伺服器端精確指數衰減 PMC、有無手錶雙軌平權 (TRIMP / sRPE÷4.0) 與三軌 EWMA 重算核心
 * - 依「日曆天」先彙整同日多筆活動（避免一日兩練被算成兩天）
 * - 自動補齊中間零負荷休息日與截至 asOfDate 的休養衰減（避免 ATL 凍結不降）
 * - 初始 CTL / ATL 預設 0（不再寫死 55），若傳入實測初值則沿用
 */
export function recalculatePmcSeries(
  logs = [],
  { initialCtl = 0, initialAtl = 0, rhr = 46, hrMax = 194, sex = 'male', asOfDate = null } = {}
) {
  const kCtl = 1 - Math.exp(-1 / 42);
  const kAtl = 1 - Math.exp(-1 / 7);
  const aCoef = sex === 'female' ? 0.86 : 0.64;
  const bCoef = sex === 'female' ? 1.67 : 1.92;

  let ctl = Number.isFinite(Number(initialCtl)) ? Number(initialCtl) : 0;
  let atl = Number.isFinite(Number(initialAtl)) ? Number(initialAtl) : 0;

  const sorted = [...logs]
    .filter((entry) => Boolean(normalizeDateKey(entry?.log_date || entry?.date)))
    .sort((a, b) =>
      normalizeDateKey(a.log_date || a.date).localeCompare(normalizeDateKey(b.log_date || b.date))
    );

  if (sorted.length === 0) {
    const tsb = ctl - atl;
    const acwr = ctl > 0 ? atl / ctl : 0;
    return {
      updatedCount: 0,
      latest: {
        ctl: Number(ctl.toFixed(1)),
        atl: Number(atl.toFixed(1)),
        tsb: Number(tsb.toFixed(1)),
        acwr: Number(acwr.toFixed(2)),
        loadSource: 'HR',
      },
      threeTrackEwma: {
        srpe: calcEwmaSnapshot([]),
        pvl: calcEwmaSnapshot([]),
        sel: calcEwmaSnapshot([]),
      },
      series: [],
    };
  }

  // 先計算每筆活動的單筆負荷，再按日曆天分組彙整
  const dayBuckets = new Map();
  const computedEntries = sorted.map((entry) => {
    const dateKey = normalizeDateKey(entry.log_date || entry.date);
    const dur = Number(entry.duration_min ?? entry.durationMin) || 0;
    const avgHr = Number(entry.avg_hr ?? entry.avgHr) || 0;
    const cr10 = Math.max(0, Math.min(10, Number(entry.cr10) || 0));
    const rawSrpe =
      Number(entry.srpe_load ?? entry.srpeLoad) > 0
        ? Number(entry.srpe_load ?? entry.srpeLoad)
        : dur > 0 && cr10 > 0
          ? Number((cr10 * dur).toFixed(1))
          : 0;

    let trimp = Number(entry.trimp);
    if (!Number.isFinite(trimp) || trimp <= 0) {
      if (dur > 0 && avgHr > rhr && hrMax > rhr) {
        const dHr = Math.max(0, Math.min(1, (avgHr - rhr) / (hrMax - rhr)));
        trimp = dur * dHr * aCoef * Math.exp(bCoef * dHr);
      } else {
        trimp = 0;
      }
    }

    const hasHrLoad = trimp > 0;
    const effectiveLoad = hasHrLoad ? trimp : rawSrpe > 0 ? rawSrpe / 4.0 : 0;
    const loadSource = hasHrLoad ? 'HR' : rawSrpe > 0 ? 'sRPE' : 'HR';
    const pvl = Number(entry.plyo_pvl ?? entry.plyoPvl) || 0;
    const sel = Number(entry.sprint_sel ?? entry.sprintSel) || 0;

    const item = {
      entry,
      dateKey,
      trimp,
      rawSrpe,
      effectiveLoad,
      loadSource,
      pvl,
      sel,
    };

    const bucket = dayBuckets.get(dateKey);
    if (!bucket) {
      dayBuckets.set(dateKey, {
        dateKey,
        items: [item],
        effectiveLoad,
        rawSrpe,
        pvl,
        sel,
        hasHr: hasHrLoad,
        hasSrpe: rawSrpe > 0,
      });
    } else {
      bucket.items.push(item);
      bucket.effectiveLoad += effectiveLoad;
      bucket.rawSrpe += rawSrpe;
      bucket.pvl += pvl;
      bucket.sel += sel;
      bucket.hasHr = bucket.hasHr || hasHrLoad;
      bucket.hasSrpe = bucket.hasSrpe || rawSrpe > 0;
    }
    return item;
  });

  const firstDate = computedEntries[0].dateKey;
  const lastLogDate = computedEntries[computedEntries.length - 1].dateKey;
  const cleanAsOf = normalizeDateKey(asOfDate);
  const endDate = cleanAsOf && cleanAsOf > lastLogDate ? cleanAsOf : lastLogDate;
  const totalDays = Math.min(diffCalendarDays(firstDate, endDate), 3650);

  const srpeDaily = [];
  const pvlDaily = [];
  const selDaily = [];
  const dayPmcMap = new Map();
  let lastLoadSource = 'HR';

  for (let offset = 0; offset <= totalDays; offset += 1) {
    const dateKey = addCalendarDays(firstDate, offset);
    const bucket = dayBuckets.get(dateKey);
    const dayLoad = bucket ? bucket.effectiveLoad : 0;
    srpeDaily.push(bucket ? bucket.rawSrpe : 0);
    pvlDaily.push(bucket ? bucket.pvl : 0);
    selDaily.push(bucket ? bucket.sel : 0);

    ctl = ctl + (dayLoad - ctl) * kCtl;
    atl = atl + (dayLoad - atl) * kAtl;
    const tsb = ctl - atl;
    const acwr = ctl > 0 ? atl / ctl : 0;
    if (bucket) {
      lastLoadSource = bucket.hasHr ? 'HR' : bucket.hasSrpe ? 'sRPE' : 'HR';
      dayPmcMap.set(dateKey, {
        ctl: Number(ctl.toFixed(1)),
        atl: Number(atl.toFixed(1)),
        tsb: Number(tsb.toFixed(1)),
        acwr: Number(acwr.toFixed(2)),
      });
    }
  }

  const series = computedEntries.map((item) => {
    const pmc = dayPmcMap.get(item.dateKey) || { ctl: 0, atl: 0, tsb: 0, acwr: 0 };
    return {
      ...item.entry,
      trimp: Number(item.trimp.toFixed(1)),
      srpe_load: Number(item.rawSrpe.toFixed(1)),
      effective_load: Number(item.effectiveLoad.toFixed(1)),
      load_source: item.loadSource,
      ctl: pmc.ctl,
      atl: pmc.atl,
      tsb: pmc.tsb,
      acwr: pmc.acwr,
    };
  });

  const latestTsb = ctl - atl;
  const latestAcwr = ctl > 0 ? atl / ctl : 0;

  return {
    updatedCount: series.length,
    latest: {
      ctl: Number(ctl.toFixed(1)),
      atl: Number(atl.toFixed(1)),
      tsb: Number(latestTsb.toFixed(1)),
      acwr: Number(latestAcwr.toFixed(2)),
      loadSource: lastLoadSource,
    },
    threeTrackEwma: {
      srpe: calcEwmaSnapshot(srpeDaily),
      pvl: calcEwmaSnapshot(pvlDaily),
      sel: calcEwmaSnapshot(selDaily),
    },
    series,
  };
}

export default async (req) => {
  if (req.method !== 'POST') {
    return Response.json({ error: '僅支援 POST 請求' }, { status: 405 });
  }

  const caller = await verifyCaller(req);
  if (!caller.ok) {
    return Response.json(
      { error: caller.error || '未提供有效憑證', code: caller.code },
      { status: caller.status || 401 }
    );
  }

  try {
    const body = await req.json();
    const {
      athleteId = null,
      logs = null,
      initialCtl = 0,
      initialAtl = 0,
      rhr = 46,
      hrMax = 194,
      sex = 'male',
      asOfDate = null,
    } = body || {};

    if (athleteId) {
      const canAccess = await assertCanAccessAthlete(caller, athleteId, { allowPhysio: false });
      if (!canAccess) {
        return Response.json({ error: '無權限重算此選手之負荷曲線' }, { status: 403 });
      }
    }

    // 雲端模式：依 athleteId 從 Supabase 讀取所有日誌並批次重寫 PMC 欄位
    if (athleteId && !Array.isArray(logs)) {
      const supabase = caller.adminDb;

      const [{ data: athleteRow }, { data: dbLogs, error: logErr }] = await Promise.all([
        supabase
          .from('athletes')
          .select('sex, age, telemetry')
          .eq('id', athleteId)
          .single(),
        supabase
          .from('training_logs')
          .select('*')
          .eq('athlete_id', athleteId)
          .is('deleted_at', null)
          .order('log_date', { ascending: true }),
      ]);

      if (logErr) throw logErr;

      const tel = athleteRow?.telemetry || {};
      const resolvedRhr = Number(tel.rhrBaseline) || rhr;
      const resolvedHrMax =
        Number(tel.hrMaxMeasured) > 100
          ? Number(tel.hrMaxMeasured)
          : Math.round(208 - 0.7 * (athleteRow?.age || 14));
      const resolvedSex = athleteRow?.sex || sex;

      const resolvedInitCtl = Number.isFinite(Number(tel.initialCtl)) ? Number(tel.initialCtl) : initialCtl;
      const resolvedInitAtl = Number.isFinite(Number(tel.initialAtl)) ? Number(tel.initialAtl) : initialAtl;

      const result = recalculatePmcSeries(dbLogs || [], {
        initialCtl: resolvedInitCtl,
        initialAtl: resolvedInitAtl,
        rhr: resolvedRhr,
        hrMax: resolvedHrMax,
        sex: resolvedSex,
        asOfDate: asOfDate || todayTaipeiServer(),
      });

      if (result.series.length > 0) {
        const updates = result.series.map((row) => ({
          id: row.id,
          athlete_id: row.athlete_id,
          log_date: row.log_date,
          trimp: row.trimp,
          ctl: row.ctl,
          atl: row.atl,
          tsb: row.tsb,
          acwr: row.acwr,
        }));
        const { error: upsertErr } = await supabase
          .from('training_logs')
          .upsert(updates, { onConflict: 'id' });
        if (upsertErr) throw upsertErr;
      }

      return Response.json({
        persistedToCloud: true,
        ...result,
      });
    }

    // 直接運算模式（仍須已通過 verifyCaller 驗證）
    const result = recalculatePmcSeries(Array.isArray(logs) ? logs : [], {
      initialCtl,
      initialAtl,
      rhr,
      hrMax,
      sex,
    });

    return Response.json({
      persistedToCloud: false,
      ...result,
    });
  } catch (err) {
    console.error('[recalc-pmc] internal error:', err?.message || 'unknown');
    return Response.json(
      { error: '重算 PMC 負荷指標失敗，請稍後再試' },
      { status: 500 }
    );
  }
};

export const config = {
  path: '/api/recalc-pmc',
  method: ['POST'],
};
