import { createRouter } from "next-connect";
import controller from "@/infra/controller.js";
import authentication from "@/models/authentication";
import authorization from "@/models/authorization";
import session from "@/models/session";

import { ForbiddenError } from "@/infra/errors";

const router = createRouter();

router.use(controller.injectAnonymousOrUser);
router.post(controller.canRequest("create:session"), postHandler);
router.delete(deleteHandler);

export default router.handler(controller.errorHandlers);

async function postHandler(request, response) {
  const userInputValues = request.body;

  const authenticatedUser = await authentication.getAuthenticatedUser(
    userInputValues.email,
    userInputValues.password,
  );

  if (!authorization.can(authenticatedUser, "create:session")) {
    throw new ForbiddenError({
      message: "You don't have permission to log in.",
      action: "Contact the support if you believe it's an error.",
    });
  }
  const newSession = await session.create(authenticatedUser.id);

  controller.setSessionCookie(newSession.token, response);

  const secureOutputValues = authorization.filterOutput(
    authenticatedUser,
    "read:session",
    newSession,
  );

  return response.status(201).json(secureOutputValues);
}

async function deleteHandler(request, response) {
  const sessionToken = request.cookies.session_id;

  const userTryingToDelete = request.context.user;

  const sessionObject = await session.findOneValidByToken(sessionToken);
  const expiredSession = await session.expiredById(sessionObject.id);
  controller.clearSessionCookie(response);

  const secureOutputValues = authorization.filterOutput(
    userTryingToDelete,
    "read:session",
    expiredSession,
  );
  return response.status(200).json(secureOutputValues);
}
