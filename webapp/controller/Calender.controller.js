sap.ui.define([
    'sap/ui/core/mvc/Controller',
    'sap/ui/model/json/JSONModel',
    'sap/m/MessageToast',
    'sap/ui/core/date/UI5Date'
],
    function (Controller, JSONModel, MessageToast, UI5Date) {
        "use strict";

        return Controller.extend("com.stef.calender.planningcalender.controller.Calender", {

            onInit: function () {
                var oTeamModel = this.getOwnerComponent().getModel("teamModel");

                // Wait for the model to load, then convert dates
                if (oTeamModel.getData()) {
                    // Data is already loaded
                    this._convertStringDatesToUI5Dates(oTeamModel);
                } else {
                    // Wait for data to load
                    oTeamModel.attachRequestCompleted(function () {
                        this._convertStringDatesToUI5Dates(oTeamModel);
                    }.bind(this));

                    oTeamModel.attachRequestFailed(function () {
                        MessageToast.show("Failed to load calendar data");
                    });
                }
            },

            _convertStringDatesToUI5Dates: function (oModel) {
                try {
                    var oData = oModel.getData();

                    if (!oData || !oData.people) {
                        console.error("Invalid data structure");
                        return;
                    }

                    // Convert startDate string to UI5Date
                    if (typeof oData.startDate === 'string') {
                        var startDateObj = new Date(oData.startDate);
                        
                        oData.startDate = UI5Date.getInstance(startDateObj);
                    }

                    // Convert appointment dates for each person
                    oData.people.forEach(function (person) {
                        if (person.appointments && Array.isArray(person.appointments)) {
                            person.appointments.forEach(function (appointment) {
                                // Convert start date
                                if (typeof appointment.start === 'string') {
                                    var startDateObj = new Date(appointment.start);
                                    appointment.start = UI5Date.getInstance(startDateObj);
                                }

                                // Convert end date
                                if (typeof appointment.end === 'string') {
                                    var endDateObj = new Date(appointment.end);
                                    appointment.end = UI5Date.getInstance(endDateObj);
                                }
                            });
                        }
                    });

                    // Force update the model
                    oModel.setData(oData);
                    oModel.refresh(true);

                    console.log("Date conversion completed successfully");

                } catch (error) {
                    console.error("Error converting dates:", error);
                    MessageToast.show("Error processing calendar data");
                }
            },

            roles: {
                manager: "manager",
                admin: "admin"
            },

            handleRoleChange: function () {
                this.getView().getModel("teamModel").refresh(true);
            },

            getUserRole: function () {
                return this.roles[this.byId("userRole").getSelectedKey()];
            },

            canModifyAppointments: function (sRole) {
                var sUserRole = this.getUserRole();
                if (sUserRole === this.roles.manager || sUserRole === this.roles.admin || sUserRole === sRole) {
                    return true;
                }
            },

            handleAppointmentDragEnter: function (oEvent) {
                if (this.isAppointmentOverlap(oEvent, oEvent.getParameter("calendarRow"))) {
                    oEvent.preventDefault();
                }
            },

            handleAppointmentDrop: function (oEvent) {
                var oAppointment = oEvent.getParameter("appointment"),
                    oStartDate = oEvent.getParameter("startDate"),
                    oEndDate = oEvent.getParameter("endDate"),
                    oCalendarRow = oEvent.getParameter("calendarRow"),
                    bCopy = oEvent.getParameter("copy"),
                    sTitle = oAppointment.getTitle(),
                    oModel = this.getView().getModel("teamModel"),
                    oAppBindingContext = oAppointment.getBindingContext("teamModel"),
                    oRowBindingContext = oCalendarRow.getBindingContext("teamModel"),
                    handleAppointmentDropBetweenRows = function () {
                        var aPath = oAppBindingContext.getPath().split("/"),
                            iIndex = aPath.pop(),
                            sRowAppointmentsPath = aPath.join("/");

                        oRowBindingContext.getObject().appointments.push(
                            oModel.getProperty(oAppBindingContext.getPath())
                        );

                        oModel.getProperty(sRowAppointmentsPath).splice(iIndex, 1);
                    };

                if (bCopy) {
                    var oProps = Object.assign({}, oModel.getProperty(oAppointment.getBindingContext("teamModel").getPath()));
                    oProps.start = oStartDate;
                    oProps.end = oEndDate;

                    oRowBindingContext.getObject().appointments.push(oProps);
                } else {
                    oModel.setProperty("start", oStartDate, oAppBindingContext);
                    oModel.setProperty("end", oEndDate, oAppBindingContext);

                    if (oAppointment.getParent() !== oCalendarRow) {
                        handleAppointmentDropBetweenRows();
                    }
                }

                oModel.refresh(true);

                MessageToast.show(oCalendarRow.getTitle() + "'s Appointment '" + sTitle + "' now starts at \n" + oStartDate + "\n and end at \n" + oEndDate + ".");
            },

            handleAppointmentResize: function (oEvent) {
                var oAppointment = oEvent.getParameter("appointment"),
                    oStartDate = oEvent.getParameter("startDate"),
                    oEndDate = oEvent.getParameter("endDate");

                if (!this.isAppointmentOverlap(oEvent, oAppointment.getParent())) {
                    MessageToast.show("Appointment '" + oAppointment.getTitle() + "' now starts at \n" + oStartDate + "\n and end at \n" + oEndDate + ".");

                    oAppointment
                        .setStartDate(oStartDate)
                        .setEndDate(oEndDate);
                } else {
                    MessageToast.show("As a manager you can not resize events if they overlap with another events");
                }
            },

            handleAppointmentCreate: function (oEvent) {
                var oStartDate = oEvent.getParameter("startDate"),
                    oEndDate = oEvent.getParameter("endDate"),
                    oPlanningCalendarRow = oEvent.getParameter("calendarRow"),
                    oModel = this.getView().getModel("teamModel"),
                    sPath = oPlanningCalendarRow.getBindingContext("teamModel").getPath();

                oModel.getProperty(sPath).appointments.push({
                    title: "New Appointment",
                    start: oStartDate,
                    end: oEndDate
                });

                MessageToast.show("New Appointment is created at \n" + oStartDate + "\n and end at \n" + oEndDate + ".");

                oModel.refresh(true);
            },

            isAppointmentOverlap: function (oEvent, oCalendarRow) {
                var oAppointment = oEvent.getParameter("appointment"),
                    oStartDate = oEvent.getParameter("startDate"),
                    oEndDate = oEvent.getParameter("endDate"),
                    bAppointmentOverlapped;

                if (this.getUserRole() === this.roles.manager) {
                    bAppointmentOverlapped = oCalendarRow.getAppointments().some(function (oCurrentAppointment) {
                        if (oCurrentAppointment === oAppointment) {
                            return;
                        }

                        var oAppStartTime = oCurrentAppointment.getStartDate().getTime(),
                            oAppEndTime = oCurrentAppointment.getEndDate().getTime();

                        if (oAppStartTime <= oStartDate.getTime() && oStartDate.getTime() < oAppEndTime) {
                            return true;
                        }

                        if (oAppStartTime < oEndDate.getTime() && oEndDate.getTime() <= oAppEndTime) {
                            return true;
                        }

                        if (oStartDate.getTime() <= oAppStartTime && oAppStartTime < oEndDate.getTime()) {
                            return true;
                        }
                    });
                }

                return bAppointmentOverlapped;
            }

        });

    });
