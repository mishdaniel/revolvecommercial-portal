-- Remove the demo VIP properties that an earlier seed.sql planted directly into
-- the properties table (North Lakes A3109, Aspley A3115, Milton A3108, Northgate
-- A3110, Wellcamp A3100, Norman Park A3107). VIP Picks should only show real
-- properties promoted from the Approve queue.
--
-- Demo seed rows are the only properties with listing_id IS NULL — every real
-- property is promoted from an incoming_listing and carries that reference. The
-- vip_list_month guard further scopes the delete to the seeded April 2026 batch.
-- financial_inputs and documents cascade on delete (see 0001_init.sql).
delete from properties
where listing_id is null
  and vip_list_month = '2026-04';
