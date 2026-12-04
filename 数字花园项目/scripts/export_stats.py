import os
import glob
import json
import sqlite3
from collections import defaultdict
from datetime import datetime, timezone, timedelta, date

tz_shanghai = timezone(timedelta(hours=8))
brain_dir = r"C:\Users\XPRO\.gemini\antigravity\brain"
db_path = r"C:\Users\XPRO\.gemini\antigravity\conversation_summaries.db"

daily_counts = defaultdict(int)
brain_convs = set()

transcripts = glob.glob(os.path.join(brain_dir, "*", ".system_generated", "logs", "transcript.jsonl"))
for path in transcripts:
    cid = os.path.basename(os.path.dirname(os.path.dirname(os.path.dirname(path))))
    brain_convs.add(cid)
    try:
        with open(path, "r", encoding="utf-8") as f:
            for line in f:
                if '"USER_INPUT"' not in line:
                    continue
                data = json.loads(line)
                if data.get("type") == "USER_INPUT" and data.get("source") == "USER_EXPLICIT":
                    cat = data.get("created_at")
                    if cat:
                        dt = datetime.fromisoformat(cat.replace("Z", "+00:00")).astimezone(tz_shanghai)
                        day_str = dt.strftime("%Y-%m-%d")
                        daily_counts[day_str] += 1
    except Exception as e:
        pass

conn = sqlite3.connect(db_path)
c = conn.cursor()
c.execute("SELECT conversation_id, last_user_input_time, last_modified_time, step_count FROM conversation_summaries WHERE nesting_depth=0")
for cid, l_time, m_time, sc in c.fetchall():
    if cid in brain_convs:
        continue
    time_str = l_time if l_time and not l_time.startswith("0001") else m_time
    if not time_str or time_str.startswith("0001"):
        continue
    try:
        dt = datetime.fromisoformat(time_str.replace("Z", "+00:00")).astimezone(tz_shanghai)
        day_str = dt.strftime("%Y-%m-%d")
        c.execute("SELECT user_step_byte_offsets FROM conversations_fts WHERE conversation_id=?", (cid,))
        fts_rows = c.fetchall()
        turns = 0
        for (ubo,) in fts_rows:
            if ubo:
                try:
                    arr = json.loads(ubo)
                    turns += len(arr)
                except:
                    pass
        if turns == 0 and sc > 0:
            turns = 1
        if turns > 0:
            daily_counts[day_str] += turns
    except Exception:
        pass

months = defaultdict(int)
month_active_days = defaultdict(int)
start_d = date(2026, 5, 1)
end_d = date(2026, 10, 31)
curr = start_d
daily_data_list = []
while curr <= end_d:
    d_str = curr.strftime("%Y-%m-%d")
    val = daily_counts.get(d_str, 0)
    daily_data_list.append({"date": d_str, "turns": val})
    m_str = curr.strftime("%Y-%m")
    months[m_str] += val
    if val > 0:
        month_active_days[m_str] += 1
    curr += timedelta(days=1)

print("Monthly breakdown:")
for m in sorted(months.keys()):
    print(f"  {m}: {months[m]} turns ({month_active_days[m]} active days)")

output_path = r"e:\DeepResearch\个人网站\数字花园项目\src\content\antigravity_stats.json"
with open(output_path, "w", encoding="utf-8") as f:
    json.dump({
        "startDate": "2026-05-01",
        "endDate": "2026-10-31",
        "totalTurns": sum(d["turns"] for d in daily_data_list),
        "totalDays": len(daily_data_list),
        "activeDays": sum(1 for d in daily_data_list if d["turns"] > 0),
        "maxTurns": max(d["turns"] for d in daily_data_list),
        "maxTurnsDate": max(daily_data_list, key=lambda x: x["turns"])["date"],
        "dailyData": daily_data_list
    }, f, ensure_ascii=False, indent=2)

print(f"Saved stats to {output_path}")
