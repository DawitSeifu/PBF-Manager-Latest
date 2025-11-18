import ConsolidatedMapper from "./consolidated/Mapper";
import ConsolidatedInvoice from "./consolidated/Invoice";

import AdminMapper from "./admin/Mapper";
import AdminInvoice from "./admin/Invoice";

import EhisMapper from "./ehis/Mapper";
import EhisInvoice from "./ehis/Invoice";

import CboMapper from "./cbo/Mapper";
import CboInvoice from "./cbo/Invoice";

import QuarterlyMapper from "./quarterly/Mapper";
import QuarterlyInvoice from "./quarterly/Invoice";

import ApprovalsMapper from "./approvals/Mapper";
import ApprovalsInvoice from "./approvals/Invoice";

import { DatePeriods } from "@blsq/blsq-report-components";
import invoiceDescriptors from "../data/invoice-descriptors.json";
import project_descriptor from "../data/2025-projectDescriptor";
import { indexBy } from "@blsq/blsq-report-components";

// Invoice codes

const HEALTH_CENTER_CODE = "health-center-invoice";
const HOSPITAL_CODE = "hospital-invoice";
const WHO_CODE = "woreda-invoice";
const ZHD_CODE = "zone-invoice";
const PURCHASER_CODE = "purchaser-invoice";
const CBO_CODE = "cbo-invoice";
const CONSOLIDATED_CODE = "consolidated-invoice";

const DESCRIPTOR_BY_CODE = indexBy(invoiceDescriptors, (e) => e.code);

const enrich = (invoice, payment_rule) => {
  payment_rule.output_data_sets.forEach((ds) => invoice.dataSets.push(ds.id));
  Object.keys(payment_rule.packages).forEach((packageCode) => {
    const hesabuPackage = payment_rule.packages[packageCode];
    invoice.dataElementGroups.push(hesabuPackage.deg_ext_id);
  });
};


enrich(
  DESCRIPTOR_BY_CODE[HEALTH_CENTER_CODE],
  project_descriptor.payment_rules.health_center_payment
);
enrich(
  DESCRIPTOR_BY_CODE[HOSPITAL_CODE],
  project_descriptor.payment_rules.hospital_payment
);
enrich(
  DESCRIPTOR_BY_CODE[WHO_CODE],
  project_descriptor.payment_rules.who_payment
);
enrich(
  DESCRIPTOR_BY_CODE[ZHD_CODE],
  project_descriptor.payment_rules.zhd_payment
);
enrich(
  DESCRIPTOR_BY_CODE[PURCHASER_CODE],
  project_descriptor.payment_rules.purchaser_payment
);
enrich(
  DESCRIPTOR_BY_CODE[CBO_CODE],
  project_descriptor.payment_rules.cbo_payment
);

const INVOICES = {
  [WHO_CODE]: {
    component: AdminInvoice,
    mapper: new AdminMapper(0),
  },
  [ZHD_CODE]: {
    component: AdminInvoice,
    mapper: new AdminMapper(0),
  },
  [PURCHASER_CODE]: {
    component: AdminInvoice,
    mapper: new AdminMapper(0),
  },
  [HEALTH_CENTER_CODE]: {
    component: QuarterlyInvoice,
    mapper: new QuarterlyMapper(),
  },
  [HOSPITAL_CODE]: {
    component: QuarterlyInvoice,
    mapper: new QuarterlyMapper(),
  },
  [CONSOLIDATED_CODE]: {
    component: ConsolidatedInvoice,
    mapper: ConsolidatedMapper,
  },
  [CBO_CODE]: {
    component: CboInvoice,
    mapper: new CboMapper(),
  },
};

class Invoices {

  hasGroup(ou, contractCode) {
    if (ou == undefined) {
      return false
    }
    const contracts = ou.activeContracts || ou.contracts
    if (contracts) {
      if (contracts.length == 0) {
        return false;
      }
      return contracts[0].codes.includes(contractCode);
    }
    return false
  }

  getInvoiceTypeCodes(ou) {
    const invoiceCodes = [];
    if (ou == undefined) {
      return []
    }
    if (this.hasGroup(ou, "pbf_health_center")) {
      invoiceCodes.push(HEALTH_CENTER_CODE);
      invoiceCodes.push(CBO_CODE);
    }

    if (this.hasGroup(ou, "pbf_hospital")) {
      invoiceCodes.push(HOSPITAL_CODE);
      invoiceCodes.push(CBO_CODE);
    }

    if (this.hasGroup(ou, "pbf_woreda")) {
      invoiceCodes.push(WHO_CODE);
    }

    if (this.hasGroup(ou, "pbf_zone")) {
      invoiceCodes.push(ZHD_CODE);
    }

    if (this.hasGroup(ou, "pbf_ehis")) {
      invoiceCodes.push(PURCHASER_CODE);
    }

    return invoiceCodes;
  }

  getAllInvoiceTypes() {
    return Object.values(DESCRIPTOR_BY_CODE);
  }

  getInvoiceType(code) {
    let invoice = DESCRIPTOR_BY_CODE[code];
    if (invoice) {
      return invoice;
    }
    throw new Error("not supported type : " + code);
  }

  getInvoiceTypes(codes) {
    return codes.map((code) => this.getInvoiceType(code));
  }
  component(code) {
    return INVOICES[code].component;
  }

  mapper(code) {
    if (INVOICES[code] == undefined) {
      debugger;
    }
    return INVOICES[code].mapper;
  }

  isCalculable(invoice, currentUser) {
    return this.getOrbfCalculations(invoice, currentUser).length !== 0;
  }

  getOrbfCalculations(invoice, currentUser) {
    if (currentUser === undefined) {
      return [];
    }

    let hZones = invoice.orgUnits;

    // const userOrgunits = currentUser.organisationUnits.map(ou => ou.id);
    const periods = DatePeriods.split(invoice.period, "quarterlyNov");
    periods[0] = periods[0].replaceAll("NovQ", "Q")

    const rawCalculations = hZones
      .filter((ou) => ou)
      .map((ou) => {
        return periods.map((period) => {
          return {
            orgUnitId: ou.id,
            period: period,
            currentUserId: currentUser.id,
          };
        });
      })
      .flat();

    // clean-up duplicates
    const calculations = rawCalculations
      .map(JSON.stringify)
      .reverse()
      .filter(function (item, index, rawCalculations) {
        return rawCalculations.indexOf(item, index + 1) === -1;
      })
      .reverse()
      .map(JSON.parse);

    return calculations;
  }
}

export default new Invoices();
