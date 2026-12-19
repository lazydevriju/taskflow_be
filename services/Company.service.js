const { Company } = require("../models/Company.model");
const CounterModel = require("../models/Counter.model");
const ticketStatusService = require("./TicketStatus.service");
const ticketPriorityService = require("./TicketPriority.service");
const { User } = require("../models/User.model");
const { toTitleCase } = require("../utils/textNormalizer");
const TicketModel = require("../models/Ticket.model");
const { Project } = require("../models/Project.model");
const TicketStatus = require("../models/TicketStatus.model");
const TicketPriority = require("../models/TicketPriority.model");
const LoginDetails = require("../models/LoginDetails.model");
const PasswordForgotOtp = require("../models/PasswordForgotOtp.model");
const ticketService = require("./Ticket.service");

const generateCompanyId = async () => {
  const counter = await CounterModel.findOneAndUpdate(
    { _id: "companyId" },
    { $inc: { seq: 1 } },
    { new: true },
  );
  if (counter) {
    return String(counter.seq);
  }
  const newCounter = await CounterModel.create({ _id: "companyId", seq: 1001 });
  return String(newCounter.seq);
};

exports.createCompany = async (companyData) => {
  const companyName = toTitleCase(companyData.name);
  const existing = await Company.findOne({ name: companyName });
  if (existing) {
    throw new Error("A company with this name already exists.");
  }

  const companyId = await generateCompanyId();
  const company = new Company({ companyId, name: companyName });
  await company.save();

  await ticketStatusService.ensureDefaultStatuses(company._id);
  await ticketPriorityService.ensureDefaultPriorities(company._id);

  return company;
};

exports.getAllCompanies = async () => {
  return await Company.find().sort({ createdDate: 1 });
};

exports.getCompanyById = async (id) => {
  const company = await Company.findById(id);
  if (!company) {
    throw new Error("Company not found.");
  }
  return company;
};

exports.updateCompanyName = async (id, name) => {
  const company = await exports.getCompanyById(id);
  company.name = toTitleCase(name);
  await company.save();
  return company;
};

exports.updateCompanyStatus = async (id, isActive) => {
  const company = await exports.getCompanyById(id);
  company.isActive = isActive;
  await company.save();
  return company;
};

exports.deleteCompany = async (id) => {
  const company = await exports.getCompanyById(id);

  const tickets = await TicketModel.find({ company: company._id }).select(
    "ticketCode",
  );
  for (const ticket of tickets) {
    if (ticket.ticketCode) {
      await ticketService.deleteTicket(ticket.ticketCode);
    }
  }
  await TicketModel.deleteMany({ company: company._id });

  const users = await User.find({ company: company._id }).select("_id");
  const userIds = users.map((u) => u._id);
  await LoginDetails.deleteMany({ user_id: { $in: userIds } });
  await PasswordForgotOtp.deleteMany({ user_id: { $in: userIds } });
  await User.deleteMany({ company: company._id });

  await Project.deleteMany({ company: company._id });
  await TicketStatus.deleteMany({ company: company._id });
  await TicketPriority.deleteMany({ company: company._id });
  await CounterModel.deleteMany({
    _id: { $regex: `^ticketCode:${company.companyId}:` },
  });

  await company.deleteOne();
  return company;
};