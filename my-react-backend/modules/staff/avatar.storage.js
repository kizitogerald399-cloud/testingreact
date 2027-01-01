const env = require('../../config/env');
const { supabaseAdmin } = require('../../config/supabase');

function getAvatarObjectPath(avatarUrl) {
  if (typeof avatarUrl !== 'string' || !avatarUrl || !env.supabaseUrl) return null;

  try {
    const url = new URL(avatarUrl);
    if (url.origin !== new URL(env.supabaseUrl).origin) return null;

    const bucketPath = '/storage/v1/object/public/avatars/';
    const bucketPathIndex = url.pathname.indexOf(bucketPath);
    if (bucketPathIndex === -1) return null;

    const objectPath = decodeURIComponent(url.pathname.slice(bucketPathIndex + bucketPath.length));
    if (!objectPath || objectPath.split('/').some((part) => !part || part === '.' || part === '..')) {
      return null;
    }
    return objectPath;
  } catch {
    return null;
  }
}

async function removeAvatarObject(filePath, context) {
  if (!filePath || !supabaseAdmin) return;

  try {
    const { error } = await supabaseAdmin.storage.from('avatars').remove([filePath]);
    if (error) console.error(`Unable to remove ${context} avatar:`, error);
  } catch (error) {
    console.error(`Unable to remove ${context} avatar:`, error);
  }
}

module.exports = { getAvatarObjectPath, removeAvatarObject };
