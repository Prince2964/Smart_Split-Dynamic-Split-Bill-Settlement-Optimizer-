const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");

const {
    createGroup,
    getGroups,
    getGroupById,
    previewInvitation,
    inviteByEmail,
    createInviteLink,
    joinGroup
} = require("../controllers/groupController");

const { deleteGroup, updateBudget, removeMember } = require('../controllers/ledgerController');

// Public route: recipient can view invitation before login
router.get("/invitation/:token", previewInvitation);

// All routes below require authentication
router.use(authMiddleware);
const workspace = require('../controllers/workspaceController');
router.get('/snapshot', workspace.snapshot);
router.get('/invitations/mine', workspace.invitations);
router.post('/invitations/:invitationId/respond', workspace.respondInvitation);
// Retire the old immediate-payment route; old clients cannot bypass approval.
router.post('/:groupId/settlements/paid', (req,res)=>res.status(410).json({message:'Update SplitSmart: payments now require recipient confirmation.'}));
const approvals = require('../controllers/paymentApprovalController');
router.post('/:groupId/settlements/requests', approvals.submit);
router.post('/:groupId/settlements/requests/:requestId/respond', approvals.respond);
router.put('/:groupId/budget', updateBudget);
router.delete('/:groupId/members/:memberId', removeMember);

router.post("/", createGroup);
router.get("/", getGroups);
router.post("/join", joinGroup);
router.get("/:groupId", getGroupById);
router.delete("/:groupId", deleteGroup);
router.post("/:groupId/invitations/email", inviteByEmail);
router.post("/:groupId/invitations/link", createInviteLink);

module.exports = router;
