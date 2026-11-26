import { version } from '../../package.json';

export default defineEventHandler(() => ({
    name: env.AUTHOR_NAME,
    avatar: env.AVATAR_URL,
    accentHue: env.ACCENT_HUE,
    version,
}));
