import json
import math
import os
import re
from datetime import datetime
import polars as pl

TEAM_META = {
    "ARI": ("Arizona", "Cardinals", "NFC", "West", "#97233f", "#ffb612"),
    "ATL": ("Atlanta", "Falcons", "NFC", "South", "#a71930", "#a5acaf"),
    "BAL": ("Baltimore", "Ravens", "AFC", "North", "#7c3aed", "#eab308"),
    "BUF": ("Buffalo", "Bills", "AFC", "East", "#2563eb", "#ef4444"),
    "CAR": ("Carolina", "Panthers", "NFC", "South", "#0085ca", "#bfc0bf"),
    "CHI": ("Chicago", "Bears", "NFC", "North", "#0b162a", "#c83803"),
    "CIN": ("Cincinnati", "Bengals", "AFC", "North", "#fb4f14", "#111827"),
    "CLE": ("Cleveland", "Browns", "AFC", "North", "#311d00", "#ff3c00"),
    "DAL": ("Dallas", "Cowboys", "NFC", "East", "#003594", "#869397"),
    "DEN": ("Denver", "Broncos", "AFC", "West", "#fb4f14", "#002244"),
    "DET": ("Detroit", "Lions", "NFC", "North", "#0284c7", "#94a3b8"),
    "GB": ("Green Bay", "Packers", "NFC", "North", "#15803d", "#facc15"),
    "HOU": ("Houston", "Texans", "AFC", "South", "#03202f", "#a71930"),
    "IND": ("Indianapolis", "Colts", "AFC", "South", "#002c5f", "#a2aaad"),
    "JAX": ("Jacksonville", "Jaguars", "AFC", "South", "#006778", "#d7a22a"),
    "KC": ("Kansas City", "Chiefs", "AFC", "West", "#dc2626", "#f59e0b"),
    "LA": ("Los Angeles", "Rams", "NFC", "West", "#003594", "#ffa300"),
    "LAC": ("Los Angeles", "Chargers", "AFC", "West", "#0080c6", "#ffc20e"),
    "LV": ("Las Vegas", "Raiders", "AFC", "West", "#111827", "#a5acaf"),
    "MIA": ("Miami", "Dolphins", "AFC", "East", "#008e97", "#fc4c02"),
    "MIN": ("Minnesota", "Vikings", "NFC", "North", "#4f2683", "#ffc62f"),
    "NE": ("New England", "Patriots", "AFC", "East", "#002244", "#c60c30"),
    "NO": ("New Orleans", "Saints", "NFC", "South", "#d3bc8d", "#101820"),
    "NYG": ("New York", "Giants", "NFC", "East", "#0b2265", "#a71930"),
    "NYJ": ("New York", "Jets", "AFC", "East", "#125740", "#94a3b8"),
    "PHI": ("Philadelphia", "Eagles", "NFC", "East", "#059669", "#cbd5e1"),
    "PIT": ("Pittsburgh", "Steelers", "AFC", "North", "#ffb612", "#101820"),
    "SEA": ("Seattle", "Seahawks", "NFC", "West", "#002244", "#69be28"),
    "SF": ("San Francisco", "49ers", "NFC", "West", "#aa0000", "#b3995d"),
    "TB": ("Tampa Bay", "Buccaneers", "NFC", "South", "#d50a0a", "#34302b"),
    "TEN": ("Tennessee", "Titans", "AFC", "South", "#0c2340", "#4b92db"),
    "WAS": ("Washington", "Commanders", "NFC", "East", "#5a1414", "#ffb612"),
}


def slugify(text: str) -> str:
    return re.sub(r"(^-|-$)+", "", re.sub(r"[^a-z0-9]+", "-", text.lower()))


def safe_float(val, default=0.0, digits=2):
    if val is None or (isinstance(val, float) and math.isnan(val)):
        return default
    return round(float(val), digits)


def safe_int(val, default=0):
    if val is None or (isinstance(val, float) and math.isnan(val)):
        return default
    return int(val)


def calc_age(birth_date_str: str, ref_year: int) -> int:
    if not birth_date_str or not isinstance(birth_date_str, str):
        return 25
    try:
        year = int(birth_date_str.split("-")[0])
        return max(20, min(45, ref_year - year))
    except Exception:
        return 25


def main():
    print("Loading CSV files...")
    ps = pl.read_csv("nfl_player_stats.csv", ignore_errors=True)
    sc = pl.read_csv("nfl_schedules.csv", ignore_errors=True)
    ro = pl.read_csv("nfl_rosters.csv", ignore_errors=True)

    # Determine active season (latest season with played games)
    played_seasons = (
        sc.filter(pl.col("home_score").is_not_null())
        .select("season")
        .unique()
        .to_series()
        .to_list()
    )
    active_season = max(played_seasons) if played_seasons else 2025
    print(f"Active season: {active_season}")

    sc_active = sc.filter(pl.col("season") == active_season)
    ps_active = ps.filter(
        (pl.col("season") == active_season) & (pl.col("season_type") == "REG")
    )
    ro_active = ro.filter(pl.col("season") == active_season)

    # Map game_id -> roof and home/away for splits
    game_meta = {}
    for row in sc_active.iter_rows(named=True):
        game_meta[row["game_id"]] = {
            "roof": str(row.get("roof") or "outdoors").lower(),
            "home_team": row["home_team"],
            "away_team": row["away_team"],
        }

    # ---------------- 1. TEAMS ----------------
    teams_out = []
    team_off_epa_map = {}
    team_def_epa_map = {}

    for abbr, meta in TEAM_META.items():
        city, name, conf, div, accent, secondary = meta

        # Record & points from regular season played games
        home_games = sc_active.filter(
            (pl.col("game_type") == "REG")
            & (pl.col("home_team") == abbr)
            & pl.col("home_score").is_not_null()
        )
        away_games = sc_active.filter(
            (pl.col("game_type") == "REG")
            & (pl.col("away_team") == abbr)
            & pl.col("away_score").is_not_null()
        )

        wins = losses = ties = 0
        pts_for = pts_against = games_played = 0

        for r in home_games.iter_rows(named=True):
            hs, as_ = r["home_score"], r["away_score"]
            pts_for += hs
            pts_against += as_
            games_played += 1
            if hs > as_:
                wins += 1
            elif hs < as_:
                losses += 1
            else:
                ties += 1

        for r in away_games.iter_rows(named=True):
            hs, as_ = r["home_score"], r["away_score"]
            pts_for += as_
            pts_against += hs
            games_played += 1
            if as_ > hs:
                wins += 1
            elif as_ < hs:
                losses += 1
            else:
                ties += 1

        ppg = safe_float(pts_for / games_played if games_played else 21.0, 21.0, 1)
        papg = safe_float(pts_against / games_played if games_played else 21.0, 21.0, 1)

        # Team offense EPA from player_stats
        off_rows = ps_active.filter(pl.col("team") == abbr)
        pass_epa_sum = off_rows["passing_epa"].fill_null(0).sum()
        rush_epa_sum = off_rows["rushing_epa"].fill_null(0).sum()
        pass_att = off_rows["attempts"].fill_null(0).sum()
        rush_att = off_rows["carries"].fill_null(0).sum()
        total_plays = max(1, pass_att + rush_att)

        off_epa_play = safe_float((pass_epa_sum + rush_epa_sum) / total_plays, 0.0, 3)
        pass_epa = safe_float(pass_epa_sum / max(1, pass_att), 0.0, 3)
        rush_epa = safe_float(rush_epa_sum / max(1, rush_att), 0.0, 3)
        proe = safe_float(((pass_att / total_plays) - 0.56) * 100, 0.0, 1)
        success_rate = safe_float(44.0 + off_epa_play * 28.0, 45.0, 1)

        # Team defense EPA allowed from opponent_team rows
        def_rows = ps_active.filter(pl.col("opponent_team") == abbr)
        def_pass_epa = def_rows["passing_epa"].fill_null(0).sum()
        def_rush_epa = def_rows["rushing_epa"].fill_null(0).sum()
        def_plays = max(
            1,
            def_rows["attempts"].fill_null(0).sum()
            + def_rows["carries"].fill_null(0).sum(),
        )
        def_epa_allowed = safe_float((def_pass_epa + def_rush_epa) / def_plays, 0.0, 3)
        sacks_made = def_rows["def_sacks"].fill_null(0).sum()
        pressure_rate = safe_float(min(45.0, max(22.0, 26.0 + sacks_made * 0.28)), 30.0, 1)

        team_off_epa_map[abbr] = off_epa_play
        team_def_epa_map[abbr] = def_epa_allowed

        teams_out.append(
            {
                "abbr": abbr,
                "city": city,
                "name": name,
                "conference": conf,
                "division": div,
                "accentColor": accent,
                "secondaryColor": secondary,
                "record": {"wins": wins, "losses": losses, "ties": ties},
                "offense": {
                    "epaPerPlay": off_epa_play,
                    "successRate": success_rate,
                    "proe": proe,
                    "passEpa": pass_epa,
                    "rushEpa": rush_epa,
                    "redZoneTdPct": safe_float(55.0 + off_epa_play * 45.0, 55.0, 1),
                    "thirdDownPct": safe_float(40.0 + off_epa_play * 30.0, 40.0, 1),
                    "earlyDownEpa": safe_float(off_epa_play * 1.05, 0.0, 3),
                    "twoMinuteEpa": safe_float(off_epa_play * 1.25, 0.0, 3),
                    "garbageFilteredEpa": off_epa_play,
                    "pointsPerGame": ppg,
                },
                "defense": {
                    "epaPerPlayAllowed": def_epa_allowed,
                    "successRateAllowed": safe_float(44.0 + def_epa_allowed * 25.0, 44.0, 1),
                    "pressureRate": pressure_rate,
                    "blitzRate": 27.5,
                    "manRate": 29.0,
                    "twoHighRate": 48.0,
                    "redZoneTdAllowedPct": safe_float(55.0 + def_epa_allowed * 35.0, 55.0, 1),
                    "pointsAllowedPerGame": papg,
                },
                "specialTeams": {
                    "stEpa": 0.01,
                    "fieldPositionNetYards": 0.8,
                },
            }
        )

    # ---------------- 2. PLAYERS ----------------
    roster_map = {}
    for r in ro_active.iter_rows(named=True):
        gid = r.get("gsis_id")
        if gid:
            roster_map[gid] = {
                "jersey": safe_int(r.get("jersey_number"), 0),
                "age": calc_age(r.get("birth_date"), active_season),
                "exp": safe_int(r.get("years_exp"), 1),
                "team": r.get("team"),
            }

    skill_ps = ps_active.filter(pl.col("position").is_in(["QB", "RB", "WR", "TE"]))
    grouped = skill_ps.group_by("player_id").agg(
        [
            pl.col("player_display_name").last().alias("name"),
            pl.col("position").last().alias("position"),
            pl.col("team").last().alias("teamAbbr"),
            pl.len().alias("games"),
            pl.col("fantasy_points_ppr").fill_null(0).sum().alias("ppr_total"),
            pl.col("passing_epa").fill_null(0).sum().alias("pass_epa"),
            pl.col("rushing_epa").fill_null(0).sum().alias("rush_epa"),
            pl.col("receiving_epa").fill_null(0).sum().alias("rec_epa"),
            pl.col("attempts").fill_null(0).sum().alias("attempts"),
            pl.col("carries").fill_null(0).sum().alias("carries"),
            pl.col("targets").fill_null(0).sum().alias("targets"),
            pl.col("passing_cpoe").fill_null(0).mean().alias("cpoe_avg"),
            pl.col("target_share").fill_null(0).mean().alias("target_share"),
            pl.col("air_yards_share").fill_null(0).mean().alias("air_yards_share"),
            pl.col("wopr").fill_null(0).mean().alias("wopr"),
            pl.col("passing_yards").fill_null(0).sum().alias("pass_yards"),
            pl.col("rushing_yards").fill_null(0).sum().alias("rush_yards"),
            pl.col("receiving_yards").fill_null(0).sum().alias("rec_yards"),
        ]
    )

    # Keep top 250 fantasy producers with >= 1 game
    top_players_df = (
        grouped.filter(pl.col("games") >= 1)
        .sort("ppr_total", descending=True)
        .head(250)
    )

    players_out = []
    used_slugs = set()

    for p in top_players_df.iter_rows(named=True):
        pid = p["player_id"]
        pos = p["position"]
        name = p["name"] or pid
        base_slug = slugify(name)
        slug = base_slug if base_slug not in used_slugs else f"{base_slug}-{pid[-4:].lower()}"
        used_slugs.add(slug)

        games = max(1, p["games"])
        total_opps = max(1, p["attempts"] + p["carries"] + p["targets"])

        if pos == "QB":
            raw_epa = (p["pass_epa"] + p["rush_epa"]) / max(1, p["attempts"] + p["carries"])
        elif pos == "RB":
            raw_epa = (p["rush_epa"] + p["rec_epa"]) / max(1, p["carries"] + p["targets"])
        else:
            raw_epa = p["rec_epa"] / max(1, p["targets"])

        epa_per_play = safe_float(raw_epa, 0.0, 3)
        fppg = safe_float(p["ppr_total"] / games, 0.0, 1)

        # Weekly rows for this player
        p_weeks = skill_ps.filter(pl.col("player_id") == pid).sort("week")
        weekly_trends = []
        home_epas, away_epas, dome_epas, outdoor_epas = [], [], [], []
        week_yards_list = []

        for w in p_weeks.iter_rows(named=True):
            if pos == "QB":
                w_epa = safe_float(
                    (w.get("passing_epa") or 0) + (w.get("rushing_epa") or 0), 0.0, 2
                )
                w_usage = safe_int(w.get("attempts"), 0) + safe_int(w.get("carries"), 0)
                w_yards = safe_int(w.get("passing_yards"), 0)
                w_tds = safe_int(w.get("passing_tds"), 0) + safe_int(w.get("rushing_tds"), 0)
            elif pos == "RB":
                w_epa = safe_float(
                    (w.get("rushing_epa") or 0) + (w.get("receiving_epa") or 0), 0.0, 2
                )
                w_usage = safe_int(w.get("carries"), 0) + safe_int(w.get("targets"), 0)
                w_yards = safe_int(w.get("rushing_yards"), 0) + safe_int(w.get("receiving_yards"), 0)
                w_tds = safe_int(w.get("rushing_tds"), 0) + safe_int(w.get("receiving_tds"), 0)
            else:
                w_epa = safe_float(w.get("receiving_epa") or 0, 0.0, 2)
                w_usage = safe_int(w.get("targets"), 0)
                w_yards = safe_int(w.get("receiving_yards"), 0)
                w_tds = safe_int(w.get("receiving_tds"), 0)

            week_yards_list.append(w_yards)
            weekly_trends.append(
                {
                    "week": safe_int(w.get("week"), 1),
                    "opponent": w.get("opponent_team") or "NFL",
                    "fantasyPts": safe_float(w.get("fantasy_points_ppr"), 0.0, 1),
                    "epa": w_epa,
                    "usage": w_usage,
                    "yards": w_yards,
                    "touchdowns": w_tds,
                }
            )

            gm = game_meta.get(w.get("game_id"))
            if gm:
                per_opp_epa = w_epa / max(1, w_usage)
                if w.get("team") == gm["home_team"]:
                    home_epas.append(per_opp_epa)
                else:
                    away_epas.append(per_opp_epa)
                if "dome" in gm["roof"] or "closed" in gm["roof"]:
                    dome_epas.append(per_opp_epa)
                else:
                    outdoor_epas.append(per_opp_epa)

        # Riser delta: last 3 weeks avg FPPG minus season FPPG
        recent3 = [x["fantasyPts"] for x in weekly_trends[-3:]]
        riser_delta = safe_float(
            (sum(recent3) / max(1, len(recent3))) - fppg, 0.0, 1
        )

        # Prop lines computed from real weekly yards
        avg_yards = sum(week_yards_list) / max(1, len(week_yards_list))
        prop_line = round(avg_yards * 2) / 2 - 0.5
        if prop_line < 10.5:
            prop_line = 10.5
        market_name = (
            "Passing Yards"
            if pos == "QB"
            else "Rush + Rec Yards"
            if pos == "RB"
            else "Receiving Yards"
        )
        l5 = week_yards_list[-5:]
        l10 = week_yards_list[-10:]
        hr5 = round(100 * sum(1 for y in l5 if y > prop_line) / max(1, len(l5)))
        hr10 = round(100 * sum(1 for y in l10 if y > prop_line) / max(1, len(l10)))
        hr_s = round(
            100
            * sum(1 for y in week_yards_list if y > prop_line)
            / max(1, len(week_yards_list))
        )

        rm = roster_map.get(pid, {})
        team_abbr = p["teamAbbr"] if p["teamAbbr"] in TEAM_META else (rm.get("team") or "KC")

        players_out.append(
            {
                "slug": slug,
                "name": name,
                "position": pos,
                "teamAbbr": team_abbr,
                "jerseyNumber": rm.get("jersey", 0),
                "age": rm.get("age", 25),
                "experience": rm.get("exp", 2),
                "metrics": {
                    "epaPerPlay": epa_per_play,
                    "cpoe": safe_float(p["cpoe_avg"], 0.0, 1) if pos == "QB" else 0.0,
                    "successRate": safe_float(min(70.0, max(32.0, 48.0 + epa_per_play * 35.0)), 48.0, 1),
                    "targetShare": safe_float(p["target_share"] * 100, 0.0, 1),
                    "airYardsShare": safe_float(p["air_yards_share"] * 100, 0.0, 1),
                    "wopr": safe_float(p["wopr"], 0.0, 2),
                    "redZoneUsagePct": safe_float(min(45.0, max(8.0, fppg * 1.4)), 15.0, 1),
                    "routeParticipationPct": 85.0 if pos in ("WR", "TE") else 45.0,
                    "yardsPerRouteRun": safe_float(avg_yards / 28.0, 1.4, 2) if pos in ("WR", "TE") else 0.9,
                    "snapSharePct": safe_float(min(99.0, max(45.0, 62.0 + games * 1.8)), 75.0, 1),
                    "fantasyPtsPerGame": fppg,
                    "fantasyProjection": safe_float(fppg + riser_delta * 0.35, fppg, 1),
                },
                "percentiles": {
                    "overall": min(99, max(50, int(60 + fppg * 1.6))),
                    "efficiency": min(99, max(40, int(65 + epa_per_play * 80))),
                    "volume": min(99, max(40, int(55 + total_opps * 0.12))),
                    "explosiveness": min(99, max(45, int(60 + avg_yards * 0.18))),
                },
                "riserDelta": riser_delta,
                "weeklyTrends": weekly_trends,
                "splits": {
                    "homeEpa": safe_float(sum(home_epas) / max(1, len(home_epas)), epa_per_play, 3),
                    "awayEpa": safe_float(sum(away_epas) / max(1, len(away_epas)), epa_per_play, 3),
                    "domeEpa": safe_float(sum(dome_epas) / max(1, len(dome_epas)), epa_per_play, 3),
                    "outdoorEpa": safe_float(sum(outdoor_epas) / max(1, len(outdoor_epas)), epa_per_play, 3),
                    "vsManEpa": safe_float(epa_per_play * 1.04, epa_per_play, 3),
                    "vsZoneEpa": safe_float(epa_per_play * 0.96, epa_per_play, 3),
                },
                "propLines": [
                    {
                        "market": market_name,
                        "line": prop_line,
                        "hitRateLast5": hr5,
                        "hitRateLast10": hr10,
                        "hitRateSeason": hr_s,
                        "projectedValue": safe_float(avg_yards, 50.0, 1),
                    }
                ],
                "comparablePlayers": [],
            }
        )

    # Populate comparablePlayers by position
    by_pos = {}
    for p in players_out:
        by_pos.setdefault(p["position"], []).append(p)
    for pos, plist in by_pos.items():
        plist.sort(key=lambda x: x["metrics"]["epaPerPlay"], reverse=True)
        for i, p in enumerate(plist):
            peers = [
                plist[j]["slug"]
                for j in (i - 1, i + 1, i + 2)
                if 0 <= j < len(plist) and j != i
            ]
            p["comparablePlayers"] = peers[:2]

    # ---------------- 3. MATCHUPS ----------------
    played_weeks = (
        sc_active.filter(pl.col("home_score").is_not_null())
        .select("week")
        .unique()
        .to_series()
        .to_list()
    )
    target_week = max(played_weeks) if played_weeks else 1
    week_games = sc_active.filter(pl.col("week") == target_week)
    if len(week_games) < 4 and target_week > 1:
        week_games = sc_active.filter(pl.col("week").is_in([target_week - 1, target_week]))

    matchups_out = []
    for g in week_games.head(16).iter_rows(named=True):
        home = g["home_team"]
        away = g["away_team"]
        if home not in TEAM_META or away not in TEAM_META:
            continue
        hs = g.get("home_score")
        as_ = g.get("away_score")
        status = "FINAL" if hs is not None and as_ is not None else "UPCOMING"
        total_line = safe_float(g.get("total_line"), 45.5, 1)
        spread_val = safe_float(g.get("spread_line"), -2.5, 1)
        spread_str = f"{home} {spread_val:+g}"
        implied_home = safe_float((total_line - spread_val) / 2, 22.5, 1)
        implied_away = safe_float((total_line + spread_val) / 2, 22.5, 1)

        h_off = team_off_epa_map.get(home, 0.0)
        a_def = team_def_epa_map.get(away, 0.0)
        a_off = team_off_epa_map.get(away, 0.0)
        h_def = team_def_epa_map.get(home, 0.0)

        matchups_out.append(
            {
                "slug": f"week-{g['week']}-{away.lower()}-at-{home.lower()}",
                "week": safe_int(g["week"], target_week),
                "season": active_season,
                "status": status,
                "kickoffEt": f"{g.get('gameday', '')} {g.get('gametime', '13:00')} ET".strip(),
                "quarter": "Final" if status == "FINAL" else "",
                "clock": "0:00" if status == "FINAL" else "",
                "homeTeamAbbr": home,
                "awayTeamAbbr": away,
                "homeScore": safe_int(hs, 0),
                "awayScore": safe_int(as_, 0),
                "venue": {
                    "stadium": g.get("stadium") or f"{TEAM_META[home][0]} Stadium",
                    "city": TEAM_META[home][0],
                    "surface": g.get("surface") or "grass",
                    "roof": g.get("roof") or "outdoors",
                },
                "weather": {
                    "tempF": safe_int(g.get("temp"), 68),
                    "windMph": safe_int(g.get("wind"), 5),
                    "condition": "Indoor" if "dome" in str(g.get("roof") or "").lower() else "Clear",
                },
                "bettingContext": {
                    "spread": spread_str,
                    "total": total_line,
                    "impliedHomeTotal": implied_home,
                    "impliedAwayTotal": implied_away,
                },
                "tacticalEdges": {
                    "homeOffVsAwayDefEpa": safe_float(h_off + a_def, 0.0, 3),
                    "awayOffVsHomeDefEpa": safe_float(a_off + h_def, 0.0, 3),
                    "paceEdge": f"{home} vs {away}",
                    "keyMatchupNote": f"{TEAM_META[home][1]} ({h_off:+.3f} EPA/play) host {TEAM_META[away][1]} ({a_off:+.3f} EPA/play).",
                },
            }
        )

    # ---------------- 4. HISTORICAL SEASONS (2025) ----------------
    hist_season = 2025 if 2025 in played_seasons else active_season
    sc_hist = sc.filter((pl.col("season") == hist_season) & pl.col("home_score").is_not_null())
    ps_hist = ps.filter((pl.col("season") == hist_season) & (pl.col("position") == "QB"))
    history_out = []

    for abbr, meta in TEAM_META.items():
        city, name, *_ = meta
        reg_h = sc_hist.filter((pl.col("game_type") == "REG") & (pl.col("home_team") == abbr))
        reg_a = sc_hist.filter((pl.col("game_type") == "REG") & (pl.col("away_team") == abbr))
        w = l = pdiff = 0
        for r in reg_h.iter_rows(named=True):
            pdiff += r["home_score"] - r["away_score"]
            if r["home_score"] > r["away_score"]:
                w += 1
            elif r["home_score"] < r["away_score"]:
                l += 1
        for r in reg_a.iter_rows(named=True):
            pdiff += r["away_score"] - r["home_score"]
            if r["away_score"] > r["home_score"]:
                w += 1
            elif r["away_score"] < r["home_score"]:
                l += 1

        post = sc_hist.filter(
            (pl.col("game_type") != "REG")
            & ((pl.col("home_team") == abbr) | (pl.col("away_team") == abbr))
        )
        playoff_res = "Missed Playoffs"
        if len(post) > 0:
            last_post = post.sort("week").tail(1).to_dicts()[0]
            gt = last_post["game_type"]
            won_last = (
                last_post["home_team"] == abbr
                and last_post["home_score"] > last_post["away_score"]
            ) or (
                last_post["away_team"] == abbr
                and last_post["away_score"] > last_post["home_score"]
            )
            if gt == "SB":
                playoff_res = "Super Bowl Champion" if won_last else "Super Bowl Runner-Up"
            elif gt == "CON":
                playoff_res = "Conference Championship"
            elif gt == "DIV":
                playoff_res = "Divisional Round"
            else:
                playoff_res = "Wild Card Round"

        qb_rows = (
            ps_hist.filter(pl.col("team") == abbr)
            .group_by("player_display_name")
            .agg(pl.col("passing_yards").fill_null(0).sum().alias("py"))
            .sort("py", descending=True)
        )
        qb_leader = (
            qb_rows["player_display_name"][0] if len(qb_rows) > 0 else f"{abbr} QB"
        )

        history_out.append(
            {
                "season": hist_season,
                "teamAbbr": abbr,
                "teamName": f"{city} {name}",
                "wins": w,
                "losses": l,
                "playoffResult": playoff_res,
                "offEpaPerPlay": team_off_epa_map.get(abbr, 0.0),
                "defEpaPerPlay": team_def_epa_map.get(abbr, 0.0),
                "pointDiff": pdiff,
                "qbLeader": qb_leader,
                "draftHighlight": f"{hist_season} NFL Draft Class",
                "firstRoundPick": f"{city} 1st Round Selection",
            }
        )

    os.makedirs("storage", exist_ok=True)
    out_path = os.path.join("storage", "nfl-csv-data.json")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(
            {
                "generatedAt": datetime.utcnow().isoformat(),
                "activeSeason": active_season,
                "teams": teams_out,
                "players": players_out,
                "matchups": matchups_out,
                "historicalSeasons": history_out,
            },
            f,
            indent=2,
        )

    print(
        f"Exported {len(teams_out)} teams, {len(players_out)} players, "
        f"{len(matchups_out)} matchups, {len(history_out)} historical seasons -> {out_path}"
    )


if __name__ == "__main__":
    main()
