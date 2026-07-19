const studentsRepo = require('../../db/repositories/studentsRepo');
const { sendText } = require('../../zalo/zaloClient');
const { WELCOME } = require('./messages');

module.exports = async function onFollow(event) {
  const zaloUserId = event.follower?.id || event.sender?.id;
  if (!zaloUserId) return;

  let student = studentsRepo.findByZaloId(zaloUserId);
  if (!student) student = studentsRepo.create(zaloUserId);
  await sendText(zaloUserId, WELCOME);
};
