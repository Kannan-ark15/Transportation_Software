export const isHofLogin = () => {
    try {
        const user = JSON.parse(localStorage.getItem('auth_user') || '{}');
        return String(user.login_prefix || '').trim().toUpperCase() === 'HOF';
    } catch {
        return false;
    }
};
