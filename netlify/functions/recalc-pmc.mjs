import { assertCanAccessAthlete, verifyCaller } from './_lib/verifyCaller.mjs';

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
 * 伺服器端精確指數衰減 PMC、有無手錶雙軌平權 (TRIMP / sRPE÷4.0) 與三軌 EWMA 重算核心 (BUG-P1-6)
 */
export function recalculatePmcSeries(
  logs = [],
  { initialCtl = 55, initialAtl = 55, rhr = 46, hrMax = 194, sex = 'male' } = {}
) {
  const kCtl = 1 - Math.exp(-1 / 42);
  const kAtl = 1 - Math.exp(-1 / 7);
  const aCoef = sex === 'female' ? 0.86 : 0.64;
  const bCoef = sex === 'female' ? 1.67 : 1.92;

  let ctl = Number.isFinite(Number(initialCtl)) ? Number(initialCtl) : 55;
  let atl = Number.isFinite(Number(initialAtl)) ? Number(initialAtl) : 55;

  const sorted = [...logs].sort((a, b) =>
    String(a.log_date || a.date || '').localeCompare(String(b.log_date || b.date || ''))
  );

  const srpeDaily = [];
  const pvlDaily = [];
  const selDaily = [];

  const series = sorted.map((entry) => {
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

    // 無手錶心率資料時，自動改採 sRPE / 4.0 等效負荷補位，不再歸零
    const hasHrLoad = trimp > 0;
    const effectiveLoad = hasHrLoad ? trimp : rawSrpe > 0 ? rawSrpe / 4.0 : 0;
    const loadSource = hasHrLoad ? 'HR' : rawSrpe > 0 ? 'sRPE' : 'HR';

    srpeDaily.push(rawSrpe);
    pvlDaily.push(Number(entry.plyo_pvl ?? entry.plyoPvl) || 0);
    selDaily.push(Number(entry.sprint_sel ?? entry.sprintSel) || 0);

    ctl = ctl + (effectiveLoad - ctl) * kCtl;
    atl = atl + (effectiveLoad - atl) * kAtl;
    const tsb = ctl - atl;
    const acwr = ctl > 0 ? atl / ctl : 0;

    return {
      ...entry,
      trimp: Number(trimp.toFixed(1)),
      srpe_load: Number(rawSrpe.toFixed(1)),
      effective_load: Number(effectiveLoad.toFixed(1)),
      load_source: loadSource,
      ctl: Number(ctl.toFixed(1)),
      atl: Number(atl.toFixed(1)),
      tsb: Number(tsb.toFixed(1)),
      acwr: Number(acwr.toFixed(2)),
    };
  });

  const latest = series[series.length - 1] || {
    ctl: Number(ctl.toFixed(1)),
    atl: Number(atl.toFixed(1)),
    tsb: Number((ctl - atl).toFixed(1)),
    acwr: ctl > 0 ? Number((atl / ctl).toFixed(2)) : 0,
    load_source: 'HR',
  };

  return {
    updatedCount: series.length,
    latest: {
      ctl: latest.ctl,
      atl: latest.atl,
      tsb: latest.tsb,
      acwr: latest.acwr,
      loadSource: latest.load_source || 'HR',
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
      initialCtl = 55,
      initialAtl = 55,
      rhr = 46,
      hrMax = 194,
      sex = 'male',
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

      const result = recalculatePmcSeries(dbLogs || [], {
        initialCtl,
        initialAtl,
        rhr: resolvedRhr,
        hrMax: resolvedHrMax,
        sex: resolvedSex,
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
