import nflreadpy as nfl

print("Downloading NFL Data...")

# NFL Player Statistics
player_stats = nfl.load_player_stats([2025, 2026])

# NFL Schedule
schedules = nfl.load_schedules([2025, 2026])

# NFL Rosters
rosters = nfl.load_rosters([2025, 2026])

# Export CSV files
player_stats.write_csv("nfl_player_stats.csv")
schedules.write_csv("nfl_schedules.csv")
rosters.write_csv("nfl_rosters.csv")

print("NFL Data Download Completed!")
print(player_stats.head())
