import { createClient } from '@supabase/supabase-js';

function getEnv(key) {
  return globalThis.Netlify?.env?.get?.(key) ?? process.env[key] ?? '';
}

/**
 * 伺服器端精確指數衰減 PMC 與男女分式 Banister TRIMP 重算核心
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

  const series = sorted.map((entry) => {
    const dur = Number(entry.duration_min ?? entry.durationMin) || 0;
    const avgHr = Number(entry.avg_hr ?? entry.avgHr) || 0;
    let trimp = Number(entry.trimp);

    if (!Number.isFinite(trimp) || trimp <= 0) {
      if (dur > 0 && avgHr > rhr && hrMax > rhr) {
        const dHr = Math.max(0, Math.min(1, (avgHr - rhr) / (hrMax - rhr)));
        trimp = dur * dHr * aCoef * Math.exp(bCoef * dHr);
      } else {
        trimp = 0;
      }
    }

    ctl = ctl + (trimp - ctl) * kCtl;
    atl = atl + (trimp - atl) * kAtl;
    const tsb = ctl - atl;
    const acwr = ctl > 0 ? atl / ctl : 0;

    return {
      ...entry,
      trimp: Number(trimp.toFixed(1)),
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
  };

  return {
    updatedCount: series.length,
    latest: {
      ctl: latest.ctl,
      atl: latest.atl,
      tsb: latest.tsb,
      acwr: latest.acwr,
    },
    series,
  };
}

export default async (req) => {
  if (req.method !== 'POST') {
    return Response.json({ error: '僅支援 POST 請求' }, { status: 405 });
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

    const supabaseUrl = (getEnv('SUPABASE_URL') || getEnv('VITE_SUPABASE_URL') || '')
      .trim()
      .replace(/\/rest\/v1\/?$/i, '')
      .replace(/\/+$/, '');
    const supabaseServiceKey = (
      getEnv('SUPABASE_SERVICE_ROLE_KEY') ||
      getEnv('SUPABASE_ANON_KEY') ||
      getEnv('VITE_SUPABASE_ANON_KEY') ||
      ''
    ).trim();

    // 雲端模式：依 athleteId 從 Supabase 讀取所有日誌並批次重寫 PMC 欄位
    if (supabaseUrl && supabaseServiceKey && athleteId && !Array.isArray(logs)) {
      const supabase = createClient(supabaseUrl, supabaseServiceKey);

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

    // 本機／直接運算模式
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
    return Response.json(
      { error: err?.message || '重算 PMC 負荷指標失敗' },
      { status: 500 }
    );
  }
};

export const config = {
  path: '/api/recalc-pmc',
  method: ['POST'],
};
