import { Activity, Data } from "./LanyardTypes";
import { ProfileSettings } from "./parameters";
import { ImageSize } from "./helpers";
import { encodeBase64 } from "./toBase64";

// External images arrive as mp:external/<hash>/<query>/https/<host>/<path>.
// The query is URL-encoded, and it is left out when the original link has none.
const getAssetUrl = (asset: string, applicationId?: string) =>
  asset.startsWith("mp:external/")
    ? asset.replace(
        /^mp:external\/[^/]*\/(?:(%3F[^/]*)\/)?https\/(.*)$/,
        (_, query = "", path) => `https://${path}${decodeURIComponent(query)}`
      )
    : `https://cdn.discordapp.com/app-assets/${applicationId}/${asset}.webp`;

export async function fetchUserImages(data: Data, settings: ProfileSettings) {
  let avatar: string;
  let avatarDecoration: string | null = null;
  let clanBadge: string | null = null;
  let assetLargeImage: string | null = null;
  let assetSmallImage: string | null = null;
  let userEmoji: string | null = null;
  let albumCover: string | null = null;

  const avatarExtension =
    data.discord_user.avatar &&
    data.discord_user.avatar.startsWith("a_") &&
    !settings.optimized
      ? "gif"
      : "webp";

  const statusExtension: string =
    data.activities[0]?.emoji?.animated && !settings.optimized ? "gif" : "webp";

  const userStatus: Activity | undefined =
    data.activities[0] && data.activities[0].type === 4
      ? data.activities[0]
      : undefined;

  const activities = data.activities
    // Filter only type 0
    .filter((activity) => activity.type === 0)
    // Filter ignored app ID
    .filter(
      (activity) =>
        !settings.ignoreAppId?.includes(activity.application_id ?? "")
    );
  const activity: Activity | undefined =
    activities.length > 0 ? activities[0] : undefined;

  if (data.discord_user.avatar) {
    avatar = await encodeBase64(
      `https://cdn.discordapp.com/avatars/${data.discord_user.id}/${
        data.discord_user.avatar
      }.${avatarExtension}?size=${avatarExtension === "gif" ? "64" : "256"}`,
      ImageSize.USER_AVATAR
    );
  } else {
    avatar = await encodeBase64(
      `https://cdn.discordapp.com/embed/avatars/${
        data.discord_user.discriminator === "0"
          ? Number(BigInt(data.discord_user.id) >> BigInt(22)) % 6
          : Number(data.discord_user.discriminator) % 5
      }.png?size=${128}`,
      ImageSize.USER_AVATAR
    );
  }

  if (
    data.discord_user.primary_guild &&
    data.discord_user.primary_guild.identity_guild_id &&
    data.discord_user.primary_guild.badge
  ) {
    clanBadge = await encodeBase64(
      `https://cdn.discordapp.com/clan-badges/${data.discord_user.primary_guild.identity_guild_id}/${data.discord_user.primary_guild.badge}.png?size=32`,
      ImageSize.SERVER_TAG
    );
  }

  if (data.discord_user.avatar_decoration_data?.asset) {
    avatarDecoration = await encodeBase64(
      `https://cdn.discordapp.com/avatar-decoration-presets/${
        data.discord_user.avatar_decoration_data.asset
      }.png?size=64&passthrough=${settings.animatedDecoration || "false"}`,
      ImageSize.USER_DECORATION
    );
  }

  if (activity?.assets?.large_image)
    assetLargeImage = await encodeBase64(
      getAssetUrl(activity.assets.large_image, activity.application_id),
      ImageSize.ACTIVITY_LARGE,
      settings.theme
    );

  if (activity?.assets?.small_image)
    assetSmallImage = await encodeBase64(
      getAssetUrl(activity.assets.small_image, activity.application_id),
      ImageSize.ACTIVITY_SMALL,
      settings.theme
    );

  if (userStatus?.emoji?.id)
    userEmoji = await encodeBase64(
      `https://cdn.discordapp.com/emojis/${userStatus.emoji.id}.${statusExtension}?size=32`,
      ImageSize.EMOJI
    );

  if (data.spotify?.album_art_url)
    albumCover = await encodeBase64(
      data.spotify.album_art_url,
      ImageSize.ACTIVITY_LARGE
    );

  // Fetch album art from non-Spotify listening activity (e.g. Apple Music via discord-music-presence)
  if (!albumCover) {
    const musicActivity = data.activities.find((a) => a.type === 2 && !data.listening_to_spotify);
    if (musicActivity?.assets?.large_image)
      albumCover = await encodeBase64(
        getAssetUrl(
          musicActivity.assets.large_image,
          musicActivity.application_id
        ),
        ImageSize.ACTIVITY_LARGE
      );
  }

  return {
    avatar,
    clanBadge,
    avatarDecoration,
    assetLargeImage,
    assetSmallImage,
    userEmoji,
    albumCover,
  };
}
