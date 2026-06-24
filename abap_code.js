const ABAP_CODE_SNIPPETS = {
  dictionary: `*======================================================================*
* CUSTOM DATABASE TABLE: ZSALES_ORDER
* Description: Stores Sales Order Header & Item details
* Created via Transaction: SE11
*======================================================================*
Field Name    Key  Data Element  Data Type  Length  Description
-----------  ---  ------------  ---------  ------  -----------------
MANDT         X    MANDT         CLNT       3       Client (Default)
ORDER_ID      X    ZORDER_ID     CHAR       10      Sales Order ID (PK)
CUST_NAME          ZCHAR40       CHAR       40      Customer Name
PROD_NAME          ZCHAR40       CHAR       40      Product Name
QUANTITY           INT4          INT        4       Quantity Ordered
PRICE              NETPR         DEC        11,2    Unit Price
TOTAL_AMOUNT       NETWR         DEC        13,2    Total Sales Amount
ORDER_DATE         DATUM         DATS       8       Order Date`,

  modulepool: `*======================================================================*
* TRANSACTION: ZVA01 (Create Sales Order)
* PROGRAM: SAPMZSALES_ORDER
* SCREEN: 0100 (Dialog Screen for Order Input)
*======================================================================*

PROGRAM sapmzsales_order.

*--- Global Data Declaration ---
DATA: gs_order TYPE zsales_order, "Structure for screen fields
      ok_code  TYPE sy-ucomm.     "Function code from GUI Status

*--- Process Before Output (PBO) Screen 0100 ---
PROCESS BEFORE OUTPUT.
  MODULE status_0100. "Sets GUI Title & Status (Buttons)

*--- Process After Input (PAI) Screen 0100 ---
PROCESS AFTER INPUT.
  MODULE exit_program AT EXIT-COMMAND. "Handles Cancel/Exit
  MODULE user_command_0100.            "Handles Save/Clear commands

*&---------------------------------------------------------------------*
*& Module STATUS_0100 OUTPUT
*&---------------------------------------------------------------------*
MODULE status_0100 OUTPUT.
  SET PF-STATUS 'STATUS_100'. "Sets Save, Clear, Exit buttons
  SET TITLEBAR 'TITLE_100'.   "Title: 'Create Sales Order'
ENDMODULE.

*&---------------------------------------------------------------------*
*& Module USER_COMMAND_0100 INPUT
*&---------------------------------------------------------------------*
MODULE user_command_0100 INPUT.
  CASE ok_code.
    WHEN 'SAVE'.
      "Calculate total amount automatically
      gs_order-total_amount = gs_order-quantity * gs_order-price.
      gs_order-order_date   = sy-datum. "System date

      "Validation Check
      IF gs_order-order_id IS INITIAL OR gs_order-cust_name IS INITIAL.
        MESSAGE 'Please fill in Order ID and Customer Name.' TYPE 'E'.
      ELSE.
        "Insert record into database table ZSALES_ORDER
        INSERT zsales_order FROM gs_order.

        IF sy-subrc = 0.
          COMMIT WORK.
          MESSAGE 'Sales Order created successfully!' TYPE 'S'.
          CLEAR gs_order. "Clear screen fields
        ELSE.
          ROLLBACK WORK.
          MESSAGE 'Error: Order ID already exists!' TYPE 'E'.
        ENDIF.
      ENDIF.
    WHEN 'CLEAR'.
      CLEAR gs_order.
      MESSAGE 'Screen cleared.' TYPE 'S'.
  ENDCASE.
  CLEAR ok_code.
ENDMODULE.

*&---------------------------------------------------------------------*
*& Module EXIT_PROGRAM INPUT
*&---------------------------------------------------------------------*
MODULE exit_program INPUT.
  LEAVE PROGRAM.
ENDMODULE.`,

  alvreport: `*======================================================================*
* TRANSACTION: ZSLS_RPT (Sales Order ALV Report)
* PROGRAM: ZSALES_ORDER_REPORT
* Description: Fetches orders and displays them using CL_SALV_TABLE
*======================================================================*

REPORT zsales_order_report.

*--- Types & Internal Tables ---
TYPES: BEGIN OF ty_report,
         order_id     TYPE zsales_order-order_id,
         cust_name    TYPE zsales_order-cust_name,
         prod_name    TYPE zsales_order-prod_name,
         quantity     TYPE zsales_order-quantity,
         price        TYPE zsales_order-price,
         total_amount TYPE zsales_order-total_amount,
         order_date   TYPE zsales_order-order_date,
       END OF ty_report.

DATA: gt_report TYPE TABLE OF ty_report,
      gr_table  TYPE REF TO cl_salv_table,
      gr_funcs  TYPE REF TO cl_salv_functions_list,
      gr_cols   TYPE REF TO cl_salv_columns_table,
      gr_col    TYPE REF TO cl_salv_column_table,
      gx_error  TYPE REF TO cx_salv_msg.

*--- Selection Screen ---
SELECTION-SCREEN BEGIN OF BLOCK b1 WITH FRAME TITLE TEXT-001.
  SELECT-OPTIONS: s_ordid FOR gs_order-order_id,
                  s_date  FOR gs_order-order_date.
SELECTION-SCREEN END OF BLOCK b1.

*--- Data Fetching ---
START-OF-SELECTION.
  SELECT order_id cust_name prod_name quantity price total_amount order_date
    FROM zsales_order
    INTO TABLE gt_report
    WHERE order_id   IN s_ordid
      AND order_date IN s_date.

  IF gt_report IS INITIAL.
    MESSAGE 'No sales orders found for criteria.' TYPE 'I'.
    LEAVE LIST-PROCESSING.
  ENDIF.

*--- ALV Instantiation & Display ---
END-OF-SELECTION.
  TRY.
      "Create ALV Instance
      cl_salv_table=>factory(
        IMPORTING
          r_salv_table = gr_table
        CHANGING
          t_table      = gt_report ).

      "Enable Standard Functions (Sorting, Filtering, Export to Excel)
      gr_funcs = gr_table->get_functions( ).
      gr_funcs->set_all( abap_true ).

      "Format Columns (Optimize Column Widths)
      gr_cols = gr_table->get_columns( ).
      gr_cols->set_optimize( abap_true ).

      "Modify Specific Column Label (e.g. Total Amount)
      gr_col ?= gr_cols->get_column( 'TOTAL_AMOUNT' ).
      gr_col->set_long_text( 'Total Invoice Amount' ).
      gr_col->set_medium_text( 'Total Amount' ).
      gr_col->set_short_text( 'Total' ).

      "Display the Table
      gr_table->display( ).

    CATCH cx_salv_msg INTO gx_error.
      MESSAGE gx_error->get_text( ) TYPE 'E'.
  ENDTRY.`,

  smartform: `*======================================================================*
* SMART FORM INVOICE PRINT program
* Description: Logic to fetch order details and call ZSMART_INVOICE
*======================================================================*

REPORT zprint_invoice_report.

DATA: gv_order_id TYPE zsales_order-order_id,
      gs_order    TYPE zsales_order,
      gv_fm_name  TYPE rs38l_fnam.

PARAMETERS: p_ordid TYPE zsales_order-order_id OBLIGATORY.

START-OF-SELECTION.
  "1. Fetch invoice details from custom table
  SELECT SINGLE * FROM zsales_order
    INTO gs_order
    WHERE order_id = p_ordid.

  IF sy-subrc <> 0.
    MESSAGE 'Sales Order not found.' TYPE 'E'.
    EXIT.
  ENDIF.

  "2. Find the dynamically generated Function Module name for Smart Form
  CALL FUNCTION 'SSF_FUNCTION_MODULE_NAME'
    EXPORTING
      formname           = 'ZSMART_INVOICE'
    IMPORTING
      fm_name            = gv_fm_name
    EXCEPTIONS
      no_form            = 1
      no_function_module = 2
      OTHERS             = 3.

  IF sy-subrc <> 0.
    MESSAGE 'Error loading Smart Form function module.' TYPE 'E'.
    EXIT.
  ENDIF.

  "3. Call the Smart Form function module to trigger print preview
  CALL FUNCTION gv_fm_name
    EXPORTING
      is_sales_order   = gs_order "Pass order details to Smart Form interface
    EXCEPTIONS
      formatting_error = 1
      internal_error   = 2
      send_error       = 3
      user_canceled    = 4
      OTHERS           = 5.

  IF sy-subrc <> 0.
    MESSAGE 'Error printing invoice via Smart Form.' TYPE 'E'.
  ENDIF.`
};
