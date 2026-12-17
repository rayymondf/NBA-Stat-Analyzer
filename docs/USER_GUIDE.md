# Using NBA Stat Analyzer

[Setup](../README.md) | [Troubleshooting](DEPLOYMENT.md#troubleshooting)

## Find a player

Press `Ctrl+K`, type two or more characters, then select a result with the arrow keys and Enter. A roster entry can have zero appearances. Try another season if the profile is empty.

## Read the profile

The headline follows season and competition. Game-level filters affect only specific views.

| Control | Where it applies |
|---|---|
| Season | Hero and all profile tabs |
| Regular season / Playoffs | Hero and all profile tabs (preseason removed from player lookup) |
| Per game / Per 36 / Per 75 / Per 100 | Overview counting-stat tiles |
| Home/away | Overview and Game Log |
| Wins/losses | Overview and Game Log |
| Starter/bench | Overview and Game Log, when starter data is available |
| Last 5/10/20 | Overview and Game Log |
| Opponent | Overview and Game Log |
| Date range | Overview and Game Log |

Use Shooting and Efficiency for shot mix and conversion. Playtime and Fouls describe availability and foul trouble. Foul types use up to ten recent games. Trends compares recent form with the season. Impact compares on/off ratings and is sensitive to lineups and opponents.

## Compare players and shots

Open The Model and choose Player vs Player or Player vs the Model. Compare the same period and check sample sizes. xFG estimates make probability from shot characteristics. Defender and shot-clock splits describe groups of attempts. See [model limitations](MODEL_CARD.md).

## Investigate a game

Games lists completed games. Filter by season, competition, team and date. Open a result for the score, runs and ranked factors. Check counterevidence before attributing a win to one factor. For one player's shots and scoring timeline, select a date in their Game Log.

## Ask AI

Gemini requires a configured key. Include player, season and comparison in each question because submissions are independent. Inspect linked evidence, filters, sample and cache status. Regular dashboards work without Gemini.
