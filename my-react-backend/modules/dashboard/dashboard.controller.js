const dashboardService = require('./dashboard.service');

function toPublicUser(user) {
  return {
    id: user.id,
    firstName: user.first_name,
    lastName: user.last_name,
    email: user.email,
    avatar_url: user.avatar_url ?? null,
  };
}

async function listUsers(req, res) {
  try {
    const { rows: users } = await dashboardService.listUsers();
    return res.json({
      success: true,
      users: users.map(toPublicUser),
    });
  } catch (error) {
    console.error('Error loading users:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
}

module.exports = { listUsers };
