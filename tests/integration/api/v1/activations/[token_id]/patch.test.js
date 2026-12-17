import activation from "@/models/activation";
import orchestrator from "@/tests/orchestrator";
import user from "@/models/user";
import { version as uuidVersion } from "uuid";

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  await orchestrator.clearDatabase();
  await orchestrator.runPendingMigrations();
});

describe("PATCH to /api/v1/activations/[token_id]", () => {
  describe("Anonymous user", () => {
    test("With nonexistent token", async () => {
      const response = await fetch(
        `http://localhost:3000/api/v1/activations/7c9e6679-7425-40de-944b-e07fc1f90ae7`,
        {
          method: "PATCH",
        },
      );

      expect(response.status).toBe(404);

      const responseBody = await response.json();

      expect(responseBody).toEqual({
        name: "NotFoundError",
        message: "Token is not valid",
        action: "Register again",
        status_code: 404,
      });
    });

    test("With expired token", async () => {
      jest.useFakeTimers({
        now: new Date(Date.now() - activation.EXPIRATION_IN_MILLISECONDS),
      });

      const createdUser = await orchestrator.createUser({
        username: "userWithExpireToken",
      });

      const expiredToken = await activation.create(createdUser.id);

      jest.useRealTimers();

      const response = await fetch(
        `http://localhost:3000/api/v1/activations/${expiredToken.id}`,
        {
          method: "PATCH",
        },
      );

      expect(response.status).toBe(404);

      const responseBody = await response.json();

      expect(responseBody).toEqual({
        name: "NotFoundError",
        message: "Token is not valid",
        action: "Register again",
        status_code: 404,
      });
    });

    test("With already used token", async () => {
      const createdUser = await orchestrator.createUser({
        username: "userWithTokenUsed",
      });

      const newToken = await activation.create(createdUser.id);
      const response = await fetch(
        `http://localhost:3000/api/v1/activations/${newToken.id}`,
        {
          method: "PATCH",
        },
      );

      expect(response.status).toBe(200);

      const response2 = await fetch(
        `http://localhost:3000/api/v1/activations/${newToken.id}`,
        {
          method: "PATCH",
        },
      );

      expect(response2.status).toBe(404);

      const response2Body = await response2.json();

      expect(response2Body).toEqual({
        name: "NotFoundError",
        message: "Token is not valid",
        action: "Register again",
        status_code: 404,
      });
    });

    test("With valid token", async () => {
      const createdUser = await orchestrator.createUser({
        username: "userWithValidToken",
      });

      const newToken = await activation.create(createdUser.id);
      const response = await fetch(
        `http://localhost:3000/api/v1/activations/${newToken.id}`,
        {
          method: "PATCH",
        },
      );

      expect(response.status).toBe(200);

      const responseBody = await response.json();
      expect(responseBody).toEqual({
        id: newToken.id,
        user_id: newToken.user_id,
        created_at: newToken.created_at.toISOString(),
        expires_at: newToken.expires_at.toISOString(),
        updated_at: responseBody.updated_at,
        used_at: responseBody.used_at,
      });

      expect(uuidVersion(responseBody.id)).toBe(4);
      expect(uuidVersion(responseBody.user_id)).toBe(4);

      expect(Date.parse(responseBody.expires_at)).not.toBeNaN();
      expect(Date.parse(responseBody.created_at)).not.toBeNaN();
      expect(Date.parse(responseBody.updated_at)).not.toBeNaN();

      expect(responseBody.updated_at > responseBody.created_at).toBe(true);

      const activatedUser = await user.findOneById(responseBody.user_id);

      expect(activatedUser.features).toEqual([
        "create:session",
        "read:session",
        "update:user",
      ]);
    });

    test("With valid token but already activated user", async () => {
      const createdUser = await orchestrator.createUser();

      await orchestrator.activateUser(createdUser);
      const newToken = await activation.create(createdUser.id);
      const response = await fetch(
        `http://localhost:3000/api/v1/activations/${newToken.id}`,
        {
          method: "PATCH",
        },
      );

      expect(response.status).toBe(403);

      const responseBody = await response.json();
      expect(responseBody).toEqual({
        name: "ForbiddenError",
        message: "You don't have permission to validate the token",
        action: "Contact the support",
        status_code: 403,
      });
    });
  });

  describe("Default user", () => {
    test("Retrieving the endpoint", async () => {
      const createdUser = await orchestrator.createUser({
        username: "activatedUser",
      });

      await orchestrator.activateUser(createdUser);

      const newToken = await activation.create(createdUser.id);
      const session = await orchestrator.createSession(createdUser.id);

      const response = await fetch(
        `http://localhost:3000/api/v1/activations/${newToken.id}`,
        {
          method: "PATCH",
          headers: { Cookie: `session_id=${session.token}` },
        },
      );

      expect(response.status).toBe(403);

      const responseBody = await response.json();

      expect(responseBody).toEqual({
        name: "ForbiddenError",
        message: "You don't have permission to execute this action",
        action: `Check if your user has the feature read:activation_token`,
        status_code: 403,
      });
    });
  });
});
