import { InternalServerError } from "@/infra/errors";

const availableFeatures = [
  // USER
  "create:user",
  "read:user",
  "read:user:self",
  "update:user",
  "update:user:others",

  //SEESSION,
  "create:session",
  "read:session",

  //ACTIVATION_TOKEN
  "read:activation_token",

  // MIGRATION
  "read:migrations",
  "run:migrations",

  // STATUS
  "read:status",
  "read:status:all",
];
function can(user, feature, resource) {
  validateUser(user);
  validateFeature(feature);

  let authorized = false;

  if (user?.features?.includes(feature)) {
    authorized = true;
  }

  if (feature === "update:user" && resource) {
    authorized = false;

    if (user.id === resource.id || can(user, "update:user:others")) {
      authorized = true;
    }
  }

  return authorized;
}

function filterOutput(user, feature, insecureValues) {
  validateUser(user);
  validateFeature(feature);
  validateResource(insecureValues);

  if (feature === "read:user") {
    return {
      id: insecureValues.id,
      username: insecureValues.username,
      features: insecureValues.features,
      created_at: insecureValues.created_at,
      updated_at: insecureValues.updated_at,
    };
  }
  if (feature === "read:user:self") {
    if (user.id === insecureValues.id) {
      return {
        id: insecureValues.id,
        username: insecureValues.username,
        email: insecureValues.email,
        features: insecureValues.features,
        created_at: insecureValues.created_at,
        updated_at: insecureValues.updated_at,
      };
    }
  }

  if (feature === "read:session") {
    if (user.id === insecureValues.user_id) {
      return {
        id: insecureValues.id,
        token: insecureValues.token,
        user_id: insecureValues.user_id,
        created_at: insecureValues.created_at,
        updated_at: insecureValues.updated_at,
        expires_at: insecureValues.expires_at,
      };
    }
  }

  if (feature === "read:activation_token") {
    return {
      id: insecureValues.id,
      user_id: insecureValues.user_id,
      created_at: insecureValues.created_at,
      updated_at: insecureValues.updated_at,
      expires_at: insecureValues.expires_at,
      used_at: insecureValues.used_at,
    };
  }

  if (feature === "read:migrations") {
    return insecureValues.map((migration) => ({
      name: migration.name,
      timestamp: migration.timestamp,
    }));
  }

  if (feature === "read:status") {
    let outputValue = {
      updated_at: insecureValues.updated_at,
      dependencies: {
        database: {
          max_connections: insecureValues.dependencies.database.max_connections,
          opened_connections:
            insecureValues.dependencies.database.opened_connections,
        },
      },
    };

    if (can(user, feature)) {
      outputValue.dependencies.database.version =
        insecureValues.dependencies.database.version;
    }
    return outputValue;
  }
}

function validateUser(user) {
  if (!user || !user.features) {
    throw new InternalServerError({
      cause: "It's necessary to provde `user` in `authorization` model",
    });
  }
}

function validateFeature(feature) {
  if (!feature || !availableFeatures.includes(feature)) {
    throw new InternalServerError({
      cause:
        "It's necessary to provde a known `feature` in `authorization` model",
    });
  }
}

function validateResource(resource) {
  if (!resource) {
    throw new InternalServerError({
      cause: "It's necessary to provde `resource` in `authorization` model",
    });
  }
}

const authorization = {
  can,
  filterOutput,
};

export default authorization;
