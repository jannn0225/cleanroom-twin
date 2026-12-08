# MAU FES core calculation transfer (2026-11-05)

Source: user-supplied Release.zip, FES.exe (.NET). Static IL inspection only; executable not run. The Release executable matched the separately supplied FES.exe. Proprietary executable, PDB, and dump are not shipped to the website.

## Recovered methods

- Module1.Pvs, W_1, H_1, DB_3, Va: fixed 101325 Pa, molecular gas constant 8314.41/28.9645, water ratio constant .62198. W_1/H_1/DB_3 round to four decimals (banker's rounding). Pvs uses the liquid-water polynomial, even below freezing, matching the inspected implementation.
- CQ / HC: Q / mean(v_in,v_out) / 3600 * signed enthalpy difference, kWth. These use the original volume-flow convention, not a new air mass-flow formulation.
- H_DB1/H_RH1: reheat temperature target, constant humidity ratio, heating only.
- H_DB2/H_RH2: preheat temperature only when inlet temperature below target and inlet humidity ratio below room target.
- H_DB3/H_RH3: enthalpy heating target, constant humidity ratio.
- MAIN.temp precooling branch: activate when inlet enthalpy exceeds target enthalpy; outlet at configured temperature and RH.
- C_DB1/C_RH1: temperature cooling, humidity ratio min(inlet, configured outlet). C_DB2/C_RH2: dewpoint branch active with inlet humidity ratio >= room humidity ratio and inlet enthalpy > target.
- MAIN.temp water-washer branch: SolveDB_ByRH_H, constant inlet enthalpy and configured outlet RH.
- HF_DB3/HF_RH3: steam injection adds 2675.44 kJ/kg steam to the air stream, targets the chosen humidity ratio. Website uses room target; FES project-specific HF_W may be separately set.
- AH: Q / mean(v) * (W_out-W_in), kg/h.
- fanHeat_DB/fanHeat_RH: temperature rise from electrical input at constant humidity ratio, cp=1.006 kJ/kgK. For design-flow mode P=Q*full-pressure/(3600*eta_total*1000).

## Explicit website choices and limits

This is **core sequential design control**, not full FES runtime equivalence. Draw-through reheat target adjustment, fan inlet/outlet design-density redistribution, strategy-specific filter pressure savings, and project-specific fuel/steam factors are not reproduced. The UI states this limitation. No claim of validated annual parity is made; a matching FES workbook and output case would be needed for end-to-end parity testing.

- Cooling load / high or low chiller COP yields allocated electrical power.
- Heating: explicit electrical COP/efficiency or external heat. External heat is separately reported, not charged as electricity.
- Electric steam generation: kg/s * (2675.44 - 4.186*feedwater_C) / efficiency. This is a separately stated website conversion, not copied FES fuel accounting. Auxiliaries must be entered, including explicit zero.
- Nonphysical precooling moisture gain is rejected, rather than silently adding moisture; water washing bypasses at or above target RH.
- Curves: user-supplied manufacturer/measured RPM, CMH, Pa, W points. Monotone stable branch required. Piecewise linear Q interpolation and between-RPM interpolation within overlapping ranges. Fixed RPM plus design/measured pressure gives one point. No cube-law power and no extrapolation. Pa must match the curve's static/total definition. W is complete electrical input. No MAU vendor curve is fabricated or copied from FFU.
- Parallel identical fans: flow and power multiplied by integer count; pressure unchanged. Multiple series fan stages must agree within 1% on curve flow. The common curve flow replaces design airflow for this model, visibly reported; no automatic density correction is applied to vendor curves. Vendor density/installation conditions must match application.
- Imported hourly weather is explicitly applied, persisted with project settings. One hourly record represents one hourly sample. Missing values block aggregate results, but available load points remain visible. Calendar gaps are not joined. Leap-year axes use 8784 hours. Selected-period consumption uses sample-average power times selected operating hours; it is not a month-specific schedule simulation. Single-point results are constant-design-condition estimates, not synthetic weather histories.
- Aggregate MAU electricity sums component electricity exactly once. Heating/cooling thermal loads and external steam are not added to electricity. Legacy aggregate mode remains selectable.

## Validation

`tests/mau-fes.cjs`: independent psychrometric reference, load units, humidity conservation, heating bypass, washer constant enthalpy, steam boundary, fan heat rise, synthetic test-only curve roots, interpolation/out-of-range checks, parallel quantities, hourly averaging, missing-data blocking, storage round-trip and aggregate energy/cost/carbon.
Legacy MAU tests explicitly select the retained legacy mode. Browser smoke tests exercise curve catalog import, selection, native keyboard inputs, computed operating point and persistence. No production sample vendor data are seeded.

## FES region/color transfer (2026-11-05, follow-up)

Static IL methods `CurrentPointColor`, `ClassifyOutdoorAirTreatmentRegion`, `GetLA2HumidityRatio`, `DB_4`, `MAIN.temp` and `ApplyPostHumidificationPreCooling` were inspected. Colors are **Blue (#0000ff), Orange (#ffa500), Red (#ff0000)**, not months and not heating/cooling UI card colors.

Boundary H is H_1(DB_4(first eligible cooling coil outlet RH, ROOM_W), that RH). DB_4 is the exact seventh-order FES vapor-pressure polynomial, rounded four decimals. Boundary W is the cooling coil outlet humidity ratio. Blue: H < boundary H; otherwise orange if W < boundary W; otherwise red. Equality goes to the higher region. The graph and energy engine share this classifier.

Blue skips precool; orange skips preheat and precool; red skips preheat and humidifier. Other stage-specific gates still apply. After humidification in blue/orange, the first precool target is reapplied if enthalpy remains above it; that thermal/electrical load is allocated once to the precool stage. The humidifier's own heat/electric boundary remains unchanged.

This classification is not a calendar-season switch. Missing design inputs show unclassified gray and block regional calculations rather than applying FES's silent red fallback. Charts at nonstandard pressure show gray with an explicit fixed-pressure explanation. A selectable sequential-only mode remains for comparison. Region-control default is on.

`tests/mau-regions.cjs` checks the recovered DB_4 numerical boundary, exact equality, all three process branches, correction attribution, color/engine agreement, selected-point outline, unavailable inputs, pressure boundary, and persistence. Full FES workbook parity and advanced optimization modes remain unverified.

## 2026-11-05：依使用者更新的室內飽和交點分區
現行規則取室內含濕量 W，沿水平等 W 線與 100% RH 飽和線相交，交點焓值為 H 分界。h < H 為藍色；h > H 且 W < 室內 W 為橘色；其餘（包括等焓邊界）為紅色。取代前述原 FES 冷卻出口 RH / DB_4 邊界，圖表與元件分區計算共用新規則，元件啟停對應不變。分色不再要求冷卻盤管設定；冷卻盤管實際負載計算仍需自身出口條件。圖中絕對濕度指 kg/kg 乾空氣的含濕量，非體積基準 g/m³。

## 盤管分析頁
核對 Release.zip 中 FES.exe 與已分析的 exe 雜湊一致。StoreMAUHourlyHeat 保存時間、來源列、月份及預熱／再熱／預冷／冷卻逐時熱量；BuildMAUHourlyValidation 檢查重複時間、非逐時間隔及年度／月加總。網站使用現有逐段熱濕計算產生的 thermal series，新增冷／熱組別、月份篩選、逐時堆疊圖、月累計圖與表格。每有效樣本代表 1 h；均值包含 0，缺值不補，合計峰值取同時相加後最大值。未移植原生 UI 或聲稱全模型一致；現行分區採使用者後續指定的室內飽和交點規則。盤管控制下拉選單直接更新 mauPlan.components，同步元件設定頁。

## 2026-11-06 電熱設定
依使用者指示，現有預熱與再熱元件一次性設為 electric、heatCOP=1（電阻加熱效率100%）；後續新增未設定熱源的加熱元件亦採此預設。這是本站明示的工程假設，並非已驗證的 FES 電熱預設值。保留先前使用者指定的逐時熱負載規則，功率=熱負載/1；年度電量按有效逐時功率×1h加總，固定再熱採全年固定負載。已設定的輔助用電另計，外部熱源與熱泵仍可由元件設定更改。

## 2026-11-06 水洗泵與加濕耗電
靜態檢查上傳 Release/FES.exe 的 AH、CaptureHumidityHour、HF_DB3/HF_RH3 與 MAIN.temp。AH 加濕量採 Q / ((vin+vout)/2) × (Wout−Win)，每逐時樣本為 1 h。MAIN.temp IL 0x5843–0x589b 的水洗泵項為 APW/60/1000 × APH × 9.81 / (APE/100) × 時數 × AIRW；AIRW 為水洗選項啟用旗標，不是台數。網站以 L/min、m、含馬達總效率 % 輸入，依此計算 kWe。全期間運轉保留原式；僅需求時運轉是網站新增的可選控制，不稱為 FES 原式。手動實測功率與公式模式互斥，公式模式另用 pumpAuxPower，避免重複加入舊的手動泵浦功率。

FES EL 為其他加濕選項旗標；HCO×AHE×EL 不應無條件疊加到水洗泵。本站不套用未確認的其他加濕模型。蒸汽空氣側仍用 2675.44 kJ/kg 注汽焓；給水熱量與電效率換算為本站明示模型，未宣稱與 FES 燃料費公式完全相同。

未選型的下游風機不再抹掉已有設計風量可計算的上游加濕結果，整機仍維持未完成提示。零負載旁通的盤管保留進入的空氣狀態，避免藍區預冷旁通把已預熱狀態重設成外氣。tests/mau-humidifier.cjs 驗證水量、單位、連續/需求控制、蒸汽、缺值、儲存及整機電量一致；尚未對完整 FES 工作簿做逐時全數比對。
