/*global QUnit*/

sap.ui.define([
	"com/stef/calender/planningcalender/controller/Calender.controller"
], function (Controller) {
	"use strict";

	QUnit.module("Calender Controller");

	QUnit.test("I should test the Calender controller", function (assert) {
		var oAppController = new Controller();
		oAppController.onInit();
		assert.ok(oAppController);
	});

});
