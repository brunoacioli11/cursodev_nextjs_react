function can(user, feature) {
  return user?.features?.includes(feature) ?? false;
}

const authorization = {
  can,
};

export default authorization;
